const STORAGE_KEY = 'racha-app-state-v1';

const elements = {
  playerForm: document.querySelector('#player-form'),
  playerName: document.querySelector('#player-name'),
  rosterList: document.querySelector('#roster-list'),
  rosterEmpty: document.querySelector('#roster-empty'),
  rosterTotal: document.querySelector('#roster-total'),
  playerCount: document.querySelector('#player-count'),
  teamCount: document.querySelector('#team-count'),
  goalCount: document.querySelector('#goal-count'),
  teamForm: document.querySelector('#team-form'),
  teamName: document.querySelector('#team-name'),
  randomTeams: document.querySelector('#random-teams'),
  teamsList: document.querySelector('#teams-list'),
  teamsEmpty: document.querySelector('#teams-empty'),
  rankingList: document.querySelector('#ranking-list'),
  rankingEmpty: document.querySelector('#ranking-empty'),
  statisticsContent: document.querySelector('#statistics-content'),
  statisticsEmpty: document.querySelector('#statistics-empty'),
  statisticsTabs: document.querySelectorAll('.statistics-tab')
};

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.players) && Array.isArray(saved.teams)) {
      return {
        players: saved.players
          .filter(player => player && typeof player.id === 'string' && typeof player.name === 'string' && Number.isFinite(player.goals))
          .map(player => ({
            ...player,
            fouls: Number.isFinite(player.fouls) ? Math.max(0, Math.floor(player.fouls)) : 0
          })),
        teams: saved.teams
          .filter(team => team && typeof team.id === 'string' && typeof team.name === 'string' && Array.isArray(team.playerIds))
          .map(team => ({
            ...team,
            cocaColas: Number.isFinite(team.cocaColas) ? Math.max(0, Math.floor(team.cocaColas)) : 0
          }))
      };
    }
  } catch (error) {
    console.error('Não foi possível carregar os dados salvos do racha.', error);
  }
  return { players: [], teams: [] };
}

let state = loadState();
const selectedPlayers = new Set();
const teamIcons = ['🟢', '🔵', '🟠', '🟣', '🔴', '⚫'];
let activeStatisticsView = 'players';

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.error('Não foi possível salvar os dados do racha.', error);
    window.alert('Não foi possível salvar os dados neste navegador.');
  }
}

function makeId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function render() {
  renderRoster();
  renderTeams();
  renderRanking();
  renderStatistics();
  elements.playerCount.textContent = state.players.length;
  elements.rosterTotal.textContent = state.players.length;
  elements.teamCount.textContent = state.teams.length;
  elements.goalCount.textContent = state.teams.reduce((total, team) => total + Math.max(0, Number(team.goals) || 0), 0);
}

function renderRoster() {
  elements.rosterList.replaceChildren();
  elements.rosterEmpty.hidden = state.players.length > 0;

  state.players.forEach(player => {
    const chip = document.createElement('span');
    chip.className = `player-chip${selectedPlayers.has(player.id) ? ' selected' : ''}`;

    const label = document.createElement('label');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = selectedPlayers.has(player.id);
    checkbox.setAttribute('aria-label', `Selecionar ${player.name} para um time`);
    checkbox.addEventListener('change', () => {
      if (checkbox.checked) selectedPlayers.add(player.id);
      else selectedPlayers.delete(player.id);
      renderRoster();
    });

    const name = document.createElement('span');
    name.textContent = player.name;
    label.append(checkbox, name);

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'remove-player';
    remove.textContent = '×';
    remove.setAttribute('aria-label', `Remover ${player.name}`);
    remove.addEventListener('click', () => {
      state.players = state.players.filter(item => item.id !== player.id);
      state.teams.forEach(team => {
        team.playerIds = team.playerIds.filter(id => id !== player.id);
      });
      selectedPlayers.delete(player.id);
      saveState();
      render();
    });

    chip.append(label, remove);
    elements.rosterList.append(chip);
  });
}

function renderTeams() {
  elements.teamsList.replaceChildren();
  elements.teamsEmpty.hidden = state.teams.length > 0;

  state.teams.forEach((team, index) => {
    const card = document.createElement('article');
    card.className = 'team-card';

    const top = document.createElement('div');
    top.className = 'team-card-top';

    const title = document.createElement('div');
    title.className = 'team-title';
    const crest = document.createElement('span');
    crest.className = 'team-crest';
    crest.textContent = teamIcons[index % teamIcons.length];
    const labels = document.createElement('div');
    const name = document.createElement('div');
    name.className = 'team-name';
    name.textContent = team.name;
    const size = document.createElement('div');
    size.className = 'team-size';
    const members = team.playerIds.map(id => state.players.find(player => player.id === id)).filter(Boolean);
    size.textContent = `${members.length} ${members.length === 1 ? 'jogador' : 'jogadores'}`;
    labels.append(name, size);
    title.append(crest, labels);

    const score = document.createElement('div');
    score.className = 'team-score';
    const decrease = document.createElement('button');
    decrease.type = 'button';
    decrease.className = 'score-button';
    decrease.textContent = '−';
    decrease.setAttribute('aria-label', `Diminuir gols de ${team.name}`);
    decrease.disabled = (Number(team.goals) || 0) <= 0;
    decrease.addEventListener('click', () => updateTeamGoals(team.id, -1));
    const goals = document.createElement('strong');
    goals.textContent = Number(team.goals) || 0;
    const increase = document.createElement('button');
    increase.type = 'button';
    increase.className = 'score-button';
    increase.textContent = '+';
    increase.setAttribute('aria-label', `Adicionar gol para ${team.name}`);
    increase.addEventListener('click', () => updateTeamGoals(team.id, 1));
    score.append(decrease, goals, increase);

    const removeTeam = document.createElement('button');
    removeTeam.type = 'button';
    removeTeam.className = 'team-remove';
    removeTeam.textContent = 'Excluir';
    removeTeam.addEventListener('click', () => {
      state.teams = state.teams.filter(item => item.id !== team.id);
      saveState();
      render();
    });
    score.append(removeTeam);
    top.append(title, score);

    const prize = document.createElement('div');
    prize.className = 'team-prize';
    const prizeLabel = document.createElement('span');
    prizeLabel.className = 'prize-label';
    prizeLabel.textContent = '🥤 Coca-Colas ganhas';
    const prizeControls = document.createElement('div');
    prizeControls.className = 'prize-controls';
    const removeCocaCola = document.createElement('button');
    removeCocaCola.type = 'button';
    removeCocaCola.className = 'score-button';
    removeCocaCola.textContent = '−';
    removeCocaCola.disabled = (Number(team.cocaColas) || 0) <= 0;
    removeCocaCola.setAttribute('aria-label', `Remover uma Coca-Cola do ${team.name}`);
    removeCocaCola.addEventListener('click', () => updateTeamCocaColas(team.id, -1));
    const cocaColaCount = document.createElement('strong');
    cocaColaCount.textContent = Number(team.cocaColas) || 0;
    const addCocaCola = document.createElement('button');
    addCocaCola.type = 'button';
    addCocaCola.className = 'score-button';
    addCocaCola.textContent = '+';
    addCocaCola.setAttribute('aria-label', `Adicionar uma Coca-Cola ao ${team.name}`);
    addCocaCola.addEventListener('click', () => updateTeamCocaColas(team.id, 1));
    prizeControls.append(removeCocaCola, cocaColaCount, addCocaCola);
    prize.append(prizeLabel, prizeControls);

    const players = document.createElement('div');
    players.className = 'team-players';
    if (members.length) {
      members.forEach(player => {
        const member = document.createElement('span');
        member.className = 'team-player';
        member.textContent = player.name;
        players.append(member);
      });
    } else {
      const empty = document.createElement('span');
      empty.className = 'team-player';
      empty.textContent = 'Nenhum jogador neste time';
      players.append(empty);
    }

    card.append(top, players, prize);
    elements.teamsList.append(card);
  });
}

function renderRanking() {
  const ranking = [...state.players].sort((a, b) => b.goals - a.goals || a.name.localeCompare(b.name, 'pt-BR'));
  elements.rankingList.replaceChildren();
  elements.rankingEmpty.hidden = ranking.length > 0;

  ranking.forEach((player, index) => {
    const row = document.createElement('li');
    row.className = 'ranking-row';
    const position = document.createElement('span');
    position.className = 'ranking-position';
    position.textContent = index + 1;
    const name = document.createElement('span');
    name.className = 'ranking-player';
    name.textContent = player.name;
    const actions = document.createElement('span');
    actions.className = 'team-score';
    const goals = document.createElement('span');
    goals.className = 'ranking-goals';
    goals.textContent = `${player.goals} ${player.goals === 1 ? 'gol' : 'gols'}`;
    const addGoal = document.createElement('button');
    addGoal.type = 'button';
    addGoal.className = 'score-button';
    addGoal.textContent = '+';
    addGoal.setAttribute('aria-label', `Adicionar gol para ${player.name}`);
    addGoal.addEventListener('click', () => {
      player.goals += 1;
      saveState();
      render();
    });
    actions.append(goals, addGoal);
    row.append(position, name, actions);
    elements.rankingList.append(row);
  });
}

function renderStatistics() {
  elements.statisticsContent.replaceChildren();
  const hasData = activeStatisticsView === 'players' ? state.players.length > 0 : state.teams.length > 0;
  elements.statisticsEmpty.hidden = hasData;
  elements.statisticsEmpty.textContent = activeStatisticsView === 'players'
    ? 'Adicione jogadores para ver as estatísticas.'
    : 'Monte times para ver as estatísticas.';
  elements.statisticsTabs.forEach(tab => {
    const active = tab.dataset.statView === activeStatisticsView;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-pressed', String(active));
  });

  if (activeStatisticsView === 'players') {
    renderPlayerStatistics();
    return;
  }
  renderTeamStatistics();
}

function renderPlayerStatistics() {
  if (state.players.length === 0) return;
  const wrapper = document.createElement('div');
  wrapper.className = 'statistics-table-wrapper';
  const table = document.createElement('table');
  table.className = 'statistics-table';
  const head = document.createElement('thead');
  const headerRow = document.createElement('tr');
  ['Jogador', 'Gols', 'Faltas'].forEach(label => {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = label;
    headerRow.append(cell);
  });
  head.append(headerRow);
  const body = document.createElement('tbody');

  [...state.players]
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    .forEach(player => {
      const row = document.createElement('tr');
      const name = document.createElement('th');
      name.scope = 'row';
      name.textContent = player.name;
      const goals = document.createElement('td');
      goals.textContent = player.goals;
      const fouls = document.createElement('td');
      fouls.className = 'statistics-controls';
      const decrease = document.createElement('button');
      decrease.type = 'button';
      decrease.className = 'score-button';
      decrease.textContent = '−';
      decrease.disabled = player.fouls <= 0;
      decrease.setAttribute('aria-label', `Remover falta de ${player.name}`);
      decrease.addEventListener('click', () => updatePlayerFouls(player.id, -1));
      const count = document.createElement('strong');
      count.textContent = player.fouls;
      const increase = document.createElement('button');
      increase.type = 'button';
      increase.className = 'score-button';
      increase.textContent = '+';
      increase.setAttribute('aria-label', `Adicionar falta para ${player.name}`);
      increase.addEventListener('click', () => updatePlayerFouls(player.id, 1));
      fouls.append(decrease, count, increase);
      row.append(name, goals, fouls);
      body.append(row);
    });

  table.append(head, body);
  wrapper.append(table);
  elements.statisticsContent.append(wrapper);
}

function renderTeamStatistics() {
  if (state.teams.length === 0) return;
  const wrapper = document.createElement('div');
  wrapper.className = 'statistics-table-wrapper';
  const table = document.createElement('table');
  table.className = 'statistics-table team-statistics-table';
  const head = document.createElement('thead');
  const headerRow = document.createElement('tr');
  ['Time', 'Jogadores', 'Gols', 'Coca-Colas'].forEach(label => {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = label;
    headerRow.append(cell);
  });
  head.append(headerRow);
  const body = document.createElement('tbody');

  state.teams.forEach(team => {
    const row = document.createElement('tr');
    const name = document.createElement('th');
    name.scope = 'row';
    name.textContent = team.name;
    const members = document.createElement('td');
    members.textContent = team.playerIds
      .map(id => state.players.find(player => player.id === id))
      .filter(Boolean)
      .map(player => player.name)
      .join(', ') || 'Sem jogadores';
    const goals = document.createElement('td');
    goals.textContent = Number(team.goals) || 0;
    const cocaColas = document.createElement('td');
    cocaColas.textContent = Number(team.cocaColas) || 0;
    row.append(name, members, goals, cocaColas);
    body.append(row);
  });

  table.append(head, body);
  wrapper.append(table);
  elements.statisticsContent.append(wrapper);
}

function updatePlayerFouls(playerId, change) {
  const player = state.players.find(item => item.id === playerId);
  if (!player) return;
  player.fouls = Math.max(0, (Number(player.fouls) || 0) + change);
  saveState();
  render();
}

function updateTeamGoals(teamId, change) {
  const team = state.teams.find(item => item.id === teamId);
  if (!team) return;
  team.goals = Math.max(0, (Number(team.goals) || 0) + change);
  saveState();
  render();
}

function updateTeamCocaColas(teamId, change) {
  const team = state.teams.find(item => item.id === teamId);
  if (!team) return;
  team.cocaColas = Math.max(0, (Number(team.cocaColas) || 0) + change);
  saveState();
  render();
}

elements.playerForm.addEventListener('submit', event => {
  event.preventDefault();
  const name = elements.playerName.value.trim();
  if (!name) return;
  if (state.players.some(player => player.name.toLocaleLowerCase('pt-BR') === name.toLocaleLowerCase('pt-BR'))) {
    window.alert('Esse jogador já está na lista.');
    return;
  }
  state.players.push({ id: makeId(), name, goals: 0, fouls: 0 });
  elements.playerName.value = '';
  saveState();
  render();
  elements.playerName.focus();
});

elements.statisticsTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    activeStatisticsView = tab.dataset.statView;
    renderStatistics();
  });
});

elements.teamForm.addEventListener('submit', event => {
  event.preventDefault();
  const name = elements.teamName.value.trim();
  if (!name) return;
  const playerIds = [...selectedPlayers];
  if (playerIds.length > 6) {
    window.alert('Um time pode ter no máximo 6 jogadores. Desmarque alguém para continuar.');
    return;
  }
  if (playerIds.length === 0) {
    window.alert('Selecione pelo menos um jogador na lista para criar o time.');
    return;
  }
  state.teams.push({ id: makeId(), name, playerIds, goals: 0, cocaColas: 0, generated: false });
  selectedPlayers.clear();
  elements.teamName.value = '';
  saveState();
  render();
});

elements.randomTeams.addEventListener('click', () => {
  if (state.players.length === 0) {
    window.alert('Adicione jogadores antes de sortear os times.');
    return;
  }
  state.teams = state.teams.filter(team => !team.generated);
  const shuffled = [...state.players].sort(() => Math.random() - 0.5);
  const baseNumber = state.teams.length;
  for (let i = 0; i < shuffled.length; i += 6) {
    const group = shuffled.slice(i, i + 6);
    const number = baseNumber + Math.floor(i / 6) + 1;
    state.teams.push({
      id: makeId(),
      name: `Time ${number}`,
      playerIds: group.map(player => player.id),
      goals: 0,
      cocaColas: 0,
      generated: true
    });
  }
  selectedPlayers.clear();
  saveState();
  render();
});

render();
