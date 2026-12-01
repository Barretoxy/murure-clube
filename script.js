import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  onSnapshot,
  deleteDoc,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  increment
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// CONFIGURAÇÃO DO SEU FIREBASE (murure-clube)
const firebaseConfig = {
  apiKey: "AIzaSyD06ePdxkd7VEZWYHtJbLhgKZMFguoF1mU",
  authDomain: "murure-clube.firebaseapp.com",
  projectId: "murure-clube",
  storageBucket: "murure-clube.firebasestorage.app",
  messagingSenderId: "765276361878",
  appId: "1:765276361878:web:20aa5e626d54c2fd2adeb7",
  measurementId: "G-RJW2G9XFGC"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// --- CONTROLE DE ABAS NO TOPO ---
window.abrirAba = (nomeAba) => {
  const abas = ["times", "rank", "config", "adm"];
  abas.forEach((aba) => {
    const painel = document.getElementById(`aba-${aba}`);
    const botao = document.getElementById(`tab-btn-${aba}`);
    if (painel) {
      painel.classList.toggle("hidden", aba !== nomeAba);
    }
    if (botao) {
      botao.classList.toggle("active", aba === nomeAba);
    }
  });
};

// --- LÓGICA DO CARROSSEL ---
let slideIndex = 0;
window.moveSlide = (step) => {
  const slides = document.querySelectorAll(".carousel-slide img");
  if (!slides.length) return;
  slideIndex = (slideIndex + step + slides.length) % slides.length;
  document.getElementById("carousel-slide").style.transform = `translateX(-${slideIndex * 100}%)`;
};
setInterval(() => window.moveSlide(1), 4000);

// --- CONFIGURAÇÃO ---
const nomeSalvoLocal = localStorage.getItem("murure_nome_jogador") || "";
if (nomeSalvoLocal) {
  document.getElementById("welcome-msg").innerText = `Olá, ${nomeSalvoLocal}!`;
  const cfgName = document.getElementById("config-name");
  if (cfgName) cfgName.value = nomeSalvoLocal;
}

window.salvarConfiguracao = () => {
  const nome = document.getElementById("config-name").value.trim();
  if (!nome) return alert("Digite seu nome ou apelido!");

  localStorage.setItem("murure_nome_jogador", nome);
  document.getElementById("welcome-msg").innerText = `Olá, ${nome}!`;
  alert("Configuração salva!");
};

// --- ROLETA DE TIMES ALEATÓRIOS ---
window.sortearTimes = () => {
  const texto = document.getElementById("players-input").value;
  const porTime = parseInt(document.getElementById("players-per-team").value, 10);
  const jogadores = texto.split(",").map((j) => j.trim()).filter((j) => j !== "");

  if (jogadores.length < 2) return alert("Insira pelo menos 2 jogadores!");
  if (!porTime || porTime < 1) return alert("Informe um número válido de jogadores por time.");

  for (let i = jogadores.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [jogadores[i], jogadores[j]] = [jogadores[j], jogadores[i]];
  }

  const container = document.getElementById("teams-result");
  container.innerHTML = "";
  let numTime = 1;

  for (let i = 0; i < jogadores.length; i += porTime) {
    const grupo = jogadores.slice(i, i + porTime);
    const card = document.createElement("div");
    card.className = "team-card";
    card.innerHTML = `<h3>Time ${numTime}</h3><p>${grupo.join("<br>")}</p>`;
    container.appendChild(card);
    numTime++;
  }
};

// --- SALVAR E LISTAR PLACARES ---
window.salvarPlacar = async () => {
  const timeA = document.getElementById("team-a").value || "Time A";
  const golsA = document.getElementById("goals-a").value || 0;
  const timeB = document.getElementById("team-b").value || "Time B";
  const golsB = document.getElementById("goals-b").value || 0;
  const artilheiros = document.getElementById("scorers").value || "Não informado";

  await addDoc(collection(db, "placares"), {
    timeA,
    golsA,
    timeB,
    golsB,
    artilheiros,
    data: new Date().toLocaleDateString("pt-BR")
  });

  document.getElementById("scorers").value = "";
  alert("Placar registrado!");
};

function carregarPlacares() {
  onSnapshot(collection(db, "placares"), (snapshot) => {
    const lista = document.getElementById("scores-list");
    lista.innerHTML = "";
    snapshot.forEach((documento) => {
      const p = documento.data();
      const li = document.createElement("li");
      li.innerHTML = `
        <div>
          <strong>${p.timeA} ${p.golsA} x ${p.golsB} ${p.timeB}</strong> (${p.data})<br>
          <small>⚽ Gols: ${p.artilheiros}</small>
        </div>
        <button class="btn-delete" onclick="apagarPlacar('${documento.id}')">Apagar</button>
      `;
      lista.appendChild(li);
    });
  });
}

// --- RANK DOS MELHORES JOGADORES ---
window.adicionarAoRanking = async () => {
  const nomeInput = document.getElementById("rank-player-name");
  const timeInput = document.getElementById("rank-player-team");

  const nome = nomeInput.value.trim();
  const time = timeInput.value.trim() || "Sem time";

  if (!nome) return alert("Digite o nome do jogador!");

  const chaveDoc = `${nome.toLowerCase().replace(/[^a-z0-9]+/g, "_")}__${time.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
  const docRef = doc(db, "ranking_melhores", chaveDoc);
  const existente = await getDoc(docRef);

  if (existente.exists()) {
    await updateDoc(docRef, {
      votos: increment(1),
      time: time
    });
  } else {
    await setDoc(docRef, {
      nome,
      time,
      votos: 1
    });
  }

  nomeInput.value = "";
  timeInput.value = "";
  alert("Voto registrado no rank!");
};

function carregarRankingMelhores() {
  onSnapshot(collection(db, "ranking_melhores"), (snapshot) => {
    const lista = document.getElementById("best-players-ranking");
    if (!lista) return;

    const itens = [];
    snapshot.forEach((documento) => {
      itens.push({ id: documento.id, ...documento.data() });
    });

    itens.sort((a, b) => (b.votos || 0) - (a.votos || 0));

    lista.innerHTML = "";
    itens.forEach((jogador, index) => {
      const li = document.createElement("li");
      const medalha = index === 0 ? "🥇" : index === 1 ? "🥈" : index === 2 ? "🥉" : `#${index + 1}`;
      li.innerHTML = `
        <div>
          <strong>${medalha} ${jogador.nome}</strong> — Time: <span>${jogador.time || "Sem time"}</span><br>
          <small>⭐ ${jogador.votos || 1} voto(s)</small>
        </div>
        <button class="btn-delete" onclick="apagarItemRanking('${jogador.id}')">Apagar</button>
      `;
      lista.appendChild(li);
    });
  });
}

window.apagarItemRanking = async (id) => {
  if (confirm("Deseja remover este jogador do rank?")) {
    await deleteDoc(doc(db, "ranking_melhores", id));
  }
};

// --- QUEM GANHOU A COCA ---
window.registrarCoca = async () => {
  const nomeInput = document.getElementById("coca-winner-name");
  const timeInput = document.getElementById("coca-winner-team");

  const ganhador = nomeInput.value.trim();
  const time = timeInput.value.trim() || "Sem time";

  if (!ganhador) return alert("Digite quem ganhou a Coca!");

  await addDoc(collection(db, "ganhadores_coca"), {
    ganhador,
    time,
    data: new Date().toLocaleDateString("pt-BR")
  });

  nomeInput.value = "";
  timeInput.value = "";
  alert("Registro de Coca salvo!");
};

function carregarCocaWinners() {
  onSnapshot(collection(db, "ganhadores_coca"), (snapshot) => {
    const lista = document.getElementById("coca-winners-list");
    if (!lista) return;

    lista.innerHTML = "";
    snapshot.forEach((documento) => {
      const c = documento.data();
      const li = document.createElement("li");
      li.innerHTML = `
        <div>
          <strong>🥤 ${c.ganhador}</strong> — Time: <span>${c.time || "Sem time"}</span> (${c.data})
        </div>
        <button class="btn-delete" onclick="apagarCoca('${documento.id}')">Apagar</button>
      `;
      lista.appendChild(li);
    });
  });
}

window.apagarCoca = async (id) => {
  if (confirm("Deseja apagar este registro da Coca?")) {
    await deleteDoc(doc(db, "ganhadores_coca", id));
  }
};

// --- FUNÇÕES DE EXCLUSÃO ---
window.apagarPlacar = async (id) => {
  if (confirm("Deseja apagar este placar?")) {
    await deleteDoc(doc(db, "placares", id));
  }
};

// INICIALIZAÇÃO
window.abrirAba("times");
carregarPlacares();
carregarRankingMelhores();
carregarCocaWinners();