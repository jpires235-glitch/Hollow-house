import type { GameState } from '../core/GameState';
import { HOBBY_LABELS } from '../data/entertainment';
import { respectTier } from '../simulation/RelationshipManager';
import { requiredRespect } from '../simulation/TaskManager';
import { el, meter } from './dom';
import { portrait } from './DialoguePanel';
import type { SurvivorMemory } from '../core/types';

export function recentMemoryLines(memories: readonly SurvivorMemory[], limit = 3): string[] {
  const chronological = [...memories].sort((a, b) => a.day - b.day || a.minute - b.minute);
  const count = Math.max(0, limit);
  return chronological.slice(Math.max(0, chronological.length - count)).map((memory) => `Day ${memory.day} · ${memory.text}`);
}

export function visibleMemoryLines(memories: readonly SurvivorMemory[], expanded: boolean, limit = 3): string[] {
  return expanded ? recentMemoryLines(memories, memories.length) : recentMemoryLines(memories, limit);
}

export function survivorPanel(
  game: GameState,
  refresh: () => void,
  notice: string,
  moveFurniture: (id: string) => void,
): HTMLElement {
  const household = game.household.snapshot();
  const pets = game.pets.list();
  const cards = game.survivors.map((s) => {
    const d = s.data;
    const task = game.tasks.activeFor(s.id);
    const memories = recentMemoryLines(d.memories);
    const targetName = (id: string) => game.registry.get(id)!.name;
    const options = game.tasks.getAvailableTasks(game.taskTargets(s.id));
    const recreation = game.availableEntertainment(s.id);
    const socialReady = recreation.some((activity) => activity.isSocial && activity.partnerId);
    const boredomBand = d.boredom.boredom <= 20 ? 'Content' : d.boredom.boredom <= 40 ? 'Restless'
      : d.boredom.boredom <= 60 ? 'Bored' : d.boredom.boredom <= 80 ? 'Very bored' : 'Extremely bored';
    const memoryList = el('ul', { class: 'memory-list' });
    const memoryListId = `memory-list-${s.id}`;
    memoryList.id = memoryListId;
    memoryList.setAttribute('data-testid', `memory-list-${s.id}`);
    let memoriesExpanded = false;
    const renderMemories = () => memoryList.replaceChildren(
      ...visibleMemoryLines(d.memories, memoriesExpanded).map((text, index) => {
        const item = el('li', { text });
        item.setAttribute('data-testid', `memory-entry-${s.id}-${index}`);
        return item;
      }),
    );
    renderMemories();
    const memoryToggle = d.memories.length > 3
      ? (() => {
        const button = el('button', {
          class: 'memory-toggle',
          text: `Show all ${d.memories.length}`,
          onClick: () => {
            memoriesExpanded = !memoriesExpanded;
            button.textContent = memoriesExpanded ? 'Show recent three' : `Show all ${d.memories.length}`;
            button.setAttribute('aria-expanded', String(memoriesExpanded));
            renderMemories();
          },
        });
        button.type = 'button';
        button.setAttribute('aria-expanded', 'false');
        button.setAttribute('aria-controls', memoryListId);
        button.setAttribute('data-testid', `toggle-memory-history-${s.id}`);
        return button;
      })()
      : null;
    return el('article', { class: 'card' },
      el('header', {}, portrait(s.id), el('div', {},
        el('h3', { text: d.name }),
        el('p', { text: d.personality.traits.join(' · ') }),
        el('p', { class: 'skills', text: Object.entries(d.skills).map(([skill, level]) =>
          `${skill} ${level}/5${level >= 5 ? ' mastered' : ` · ${Math.floor(d.skillProgress[skill as keyof typeof d.skills] ?? 0)}/100 to next`}`).join('  ') }),
        el('p', { class: 'small', text: 'Skill levels improve related work efficiency; relevant completed work fills the next-level meter.' }))),
      meter('Respect', d.respect, '#d9a441'),
      meter('Affection', d.affection, '#d9697c'),
      meter('Health', d.health, '#c8554a'),
      meter('Fullness', d.hunger, '#8aa85a'),
      meter('Energy', d.energy, '#5b88b5'),
      meter('Morale', d.morale, '#9b74b5'),
      meter('Boredom', d.boredom.boredom, '#b28c58'),
      el('p', { class: 'small', text: `Mood: ${boredomBand} · Satisfaction: ${Math.round(d.boredom.entertainment)}` }),
      el('p', { text: `Trust level: ${respectTier(d.respect)}` }),
      el('p', { text: `Now: ${s.activity}` }),
      el('section', { class: 'recreation' },
        el('h4', { text: 'Activities and hobbies' }),
        el('p', { class: 'small', text: `Enjoys: ${d.boredom.favoriteHobbies.map((hobby) => HOBBY_LABELS[hobby]).join(', ')}` }),
        el('p', { class: 'small', text: `Less interested in: ${d.boredom.dislikedHobbies.map((hobby) => HOBBY_LABELS[hobby]).join(', ')}` }),
        el('p', { class: 'small', text: `Available: ${recreation.length ? [...new Set(recreation.map((activity) => `${activity.activityLabel} at ${activity.objectName}`))].join(', ') : 'No free activity spots right now.'}` }),
        el('p', { class: 'small comment', text: `“${d.boredom.recentComment}”` }),
        el('div', { class: 'tasks' },
          ...recreation.map((activity) => el('button', {
            text: activity.isSocial && activity.partnerId
              ? `${activity.activityLabel} with ${game.survivor(activity.partnerId).data.name}`
              : `Choose ${activity.activityLabel} at ${activity.objectName}`,
            onClick: () => { game.assignRecreation(s.id, activity.objectId, activity.hobby); refresh(); },
          })),
          el('button', {
            text: 'Encourage social time',
            disabled: !socialReady,
            onClick: () => { game.encourageSocial(s.id); refresh(); },
          }),
          ...(d.boredom.currentActivity || d.boredom.manualActivity ? [el('button', {
            class: 'ghost', text: 'Clear recreation choice',
            onClick: () => { game.cancelRecreation(s.id); refresh(); },
          })] : []),
        ),
      ),
      el('p', { text: task ? `Task: ${task.type.toLowerCase()} — ${targetName(task.targetObjectId)} (${task.status.toLowerCase().replace('_', ' ')}, ${Math.floor((task.progress / task.requiredProgress) * 100)}%)` : 'Task: none' }),
      el('div', { class: 'tasks' },
        ...options.map((o) => el('button', {
          text: `${o.type.toLowerCase()} · ${targetName(o.targetObjectId).toLowerCase()}${d.respect < requiredRespect(d, o.type) ? ' 🔒' : ''}`,
          onClick: () => { game.assign(s.id, o.type, o.targetObjectId); refresh(); },
        })),
        ...(task ? [el('button', { class: 'ghost', text: 'Cancel task', onClick: () => { game.cancelTask(s.id); refresh(); } })] : []),
      ),
      el('p', { class: 'small', text: `Friendship with others: ${Object.entries(d.relationships).map(([k, v]) => `${game.survivor(k).data.name} ${Math.round(v)}`).join(', ')}` }),
      el('section', { class: 'memories' },
        el('div', { class: 'memory-heading' },
          el('h4', { text: 'Recent memories' }),
          ...(memoryToggle ? [memoryToggle] : []),
        ),
        memories.length ? memoryList : el('p', { class: 'small memory-empty', text: 'No major memories yet.' }),
      ),
    );
  });
  const log = game.relationships.log.slice(0, 6).map((l) =>
    el('li', { text: `Day ${l.day} · ${game.survivor(l.survivorId).data.name}: ${l.text} (respect ${l.respect >= 0 ? '+' : ''}${l.respect}, affection +${l.affection})` }));
  const furnishings = game.buildableEntertainment();
  const hasOutdoorPlot = game.registry.all().some((object) => game.farming.isOutdoorPlot(object) && object.built);
  return el('section', { class: 'panel wide' },
    el('h2', { text: 'Household Overview' }),
    el('p', { class: 'notice', text: notice }),
    el('section', { class: 'household-status' },
      el('div', {},
        el('h3', { text: `Homestead ${household.homesteadLevel} · ${household.homesteadTitle}` }),
        el('p', { class: 'small', text: `Development score ${household.homesteadScore} · ${household.functionalRooms}/${household.totalRooms} rooms working · ${household.availableBeds} beds` }),
        el('p', { class: 'small', text: household.progressToNextLevel === 100 ? 'Highest homestead level reached.' : `${household.progressToNextLevel}% toward the next homestead level.` })),
      meter('Wellbeing', household.wellbeing, '#79a867'),
      el('p', { class: 'small', text: 'Wellbeing combines food, rest, morale, safety, social connection, recreation, and housing condition.' }),
      el('div', { class: 'wellbeing-factors' }, ...household.factors.map((factor) =>
        el('p', { class: 'small', text: `${factor.label}: ${Math.round(factor.score)} — ${factor.explanation}` }))),
      el('p', { class: 'small issues', text: household.issues.length ? `Needs attention: ${household.issues.join(' ')}` : 'No urgent household needs.' }),
    ),
    el('section', { class: 'homestead-projects' },
      el('h3', { text: 'Property projects' }),
      el('div', { class: 'project-list' }, ...game.homestead.projectSummary().map((line) => el('p', { class: 'small', text: line }))),
    ),
    el('section', { class: 'pets' },
      el('h3', { text: 'Companions' }),
      ...(pets.length ? pets.map((pet) => el('article', { class: 'pet-card' },
        el('h4', { text: `${pet.definition.species[0].toUpperCase()}${pet.definition.species.slice(1)} · follows ${game.survivor(pet.favoriteSurvivorId).data.name}` }),
        meter('Hunger', pet.hunger, '#8aa85a'),
        meter('Energy', pet.energy, '#5b88b5'),
        el('p', { class: pet.hunger < 35 || pet.energy < 25 ? 'warning' : 'small', text:
          pet.hunger < 35 ? 'Needs food soon.' : pet.energy < 25 ? 'Very tired; help them rest.' : pet.hunger < 60 ? 'Could use a meal.' : pet.energy < 60 ? 'Could use some rest.' : `Currently ${pet.behaviorState.toLowerCase()}.` }),
        el('p', { class: 'small', text: `Bond with ${game.survivor(pet.favoriteSurvivorId).data.name}: ${Math.round(pet.affection[pet.favoriteSurvivorId] ?? 0)}` }),
        el('div', { class: 'tasks' },
          el('button', {
            text: 'Feed (1 shared food)',
            disabled: pet.hunger >= 95 || game.resources.shared('food') < 1,
            onClick: () => { game.feedPet(pet.id); refresh(); },
          }),
          el('button', {
            text: 'Help rest',
            disabled: pet.energy >= 95,
            onClick: () => { game.helpPetRest(pet.id); refresh(); },
          }),
        ),
      ))
        : [el('p', { class: 'small', text: 'No pets yet. Adopt a dog or cat; each costs 3 shared food.' })]),
      el('div', { class: 'tasks' },
        ...(['dog', 'cat'] as const).map((species) => el('button', {
          text: game.pets.hasSpecies(species) ? `Adopt ${species} · already home` : `Adopt ${species} (3 food)`,
          disabled: game.pets.hasSpecies(species) || game.resources.shared('food') < 3,
          onClick: () => {
            if (!game.adoptPet(species)) game.say('You need 3 shared food and an available companion spot.', 'alert');
            refresh();
          },
        })),
      ),
    ),
    el('div', { class: 'cards' }, ...cards),
    el('section', { class: 'furnishings' },
      el('h3', { text: 'Furniture and garden projects' }),
      el('p', { class: 'small', text: 'Start new furniture and garden projects at the Workbench. Then interact with the worksite or assign a survivor a Construct task. Finished furnishings can be moved from here.' }),
      ...(hasOutdoorPlot && !game.door.isOpen
        ? [el('p', { class: 'small', text: 'Open the front door before assigning survivors to outdoor farm work.' })]
        : []),
      el('div', { class: 'tasks' },
        ...furnishings.filter((item) => item.planned).map((item) =>
          el('p', { class: 'small', text: `${item.name} · construction ${item.progress}% complete` })),
        ...furnishings.filter((item) => item.built).map((item) => el('button', {
          text: `Move ${item.name}`,
          onClick: () => moveFurniture(item.id),
        })),
      ),
    ),
    el('h3', { text: 'Recent moments' }),
    el('ul', {}, ...(log.length ? log : [el('li', { text: 'Nothing yet. Go and say hello.' })])),
  );
}
