import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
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

// 1. CONFIGURAÇÃO DO SEU FIREBASE (murure-clube)
const firebaseConfig = {
  apiKey: "AIzaSyD06ePdxkd7VEZWYHtJbLhgKZMFguoF1mU",
  authDomain: "murure-clube.firebaseapp.com",
  projectId: "murure-clube",
  storageBucket: "murure-clube.firebasestorage.app",
  messagingSenderId: "765276361878",
  appId: "1:765276361878:web:20aa5e626d54c2fd2adeb7",
  measurementId: "G-RJW2G9XFGC"
};

// 2. E-MAIL DO ADMINISTRADOR
const ADMIN_EMAIL = "seixask715@gmail.com";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let isRegisterMode = false;
let currentUserIsAdmin = false;
let currentUserId = null;

// --- FUNÇÃO PARA CENSURAR E-MAIL ---
function mascararEmail(email = "") {
  const partes = email.split("@");
  if (partes.length !== 2) return "e-mail oculto";
  const usuario = partes[0];
  const dominio = partes[1];

  if (usuario.length <= 2) {
    return `${usuario[0] || "*"}***@${dominio}`;
  }
  const inicio = usuario[0];
  const fim = usuario[usuario.length - 1];
  const meio = "*".repeat(Math.min(usuario.length - 2, 7));
  return `${inicio}${meio}${fim}@${dominio}`;
}

// --- CONTROLE DE ABAS NO TOPO ---
window.abrirAba = (nomeAba) => {
  if (nomeAba === "adm" && !currentUserIsAdmin) {
    nomeAba = "times";
  }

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

// --- LOGIN E CADASTRO ---
window.toggleAuthMode = () => {
  isRegisterMode = !isRegisterMode;
  document.getElementById("auth-title").innerText = isRegisterMode ? "Criar Conta no Clube" : "Entrar no Clube";
  document.getElementById("btn-auth-submit").innerText = isRegisterMode ? "Cadastrar" : "Entrar";
  document.getElementById("auth-name").classList.toggle("hidden", !isRegisterMode);
};

window.handleAuth = async () => {
  const email = document.getElementById("auth-email").value.trim();
  const pass = document.getElementById("auth-pass").value;
  const name = document.getElementById("auth-name").value.trim();

  try {
    if (isRegisterMode) {
      if (!name) return alert("Digite seu nome ou apelido!");
      const cred = await createUserWithEmailAndPassword(auth, email, pass);
      await setDoc(doc(db, "usuarios", cred.user.uid), {
        nome: name,
        email: email
      });
    } else {
      await signInWithEmailAndPassword(auth, email, pass);
    }
  } catch (error) {
    alert("Erro: " + error.message);
  }
};

window.logout = () => signOut(auth);

// Monitora quem está logado
onAuthStateChanged(auth, async (user) => {
  if (user) {
    currentUserId = user.uid;
    document.getElementById("auth-section").classList.add("hidden");
    document.getElementById("app-section").classList.remove("hidden");
    document.getElementById("btn-logout").classList.remove("hidden");

    const userDoc = await getDoc(doc(db, "usuarios", user.uid));
    const nomeJogador = userDoc.exists() && userDoc.data().nome ? userDoc.data().nome : user.email;

    document.getElementById("welcome-msg").innerText = `Olá, ${nomeJogador}!`;
    const cfgName = document.getElementById("config-name");
    if (cfgName) cfgName.value = userDoc.exists() && userDoc.data().nome ? userDoc.data().nome : "";

    const tabAdm = document.getElementById("tab-btn-adm");
    if (user.email === ADMIN_EMAIL) {
      currentUserIsAdmin = true;
      if (tabAdm) tabAdm.classList.remove("hidden");
      carregarUsuariosADM();
    } else {
      currentUserIsAdmin = false;
      if (tabAdm) tabAdm.classList.add("hidden");
    }

    window.abrirAba("times");
    carregarPlacares();
    carregarRankingMelhores();
    carregarCocaWinners();
  } else {
    currentUserId = null;
    currentUserIsAdmin = false;
    document.getElementById("auth-section").classList.remove("hidden");
    document.getElementById("app-section").classList.add("hidden");
    document.getElementById("btn-logout").classList.add("hidden");
    document.getElementById("welcome-msg").innerText = "Visitante";
  }
});

// --- CONFIGURAÇÃO ---
window.salvarConfiguracao = async () => {
  if (!currentUserId) return;
  const nome = document.getElementById("config-name").value.trim();

  if (!nome) return alert("Digite seu nome ou apelido!");

  await setDoc(doc(db, "usuarios", currentUserId), { nome }, { merge: true });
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
        ${currentUserIsAdmin ? `<button class="btn-delete" onclick="apagarPlacar('${documento.id}')">Apagar</button>` : ""}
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
        ${currentUserIsAdmin ? `<button class="btn-delete" onclick="apagarItemRanking('${jogador.id}')">Apagar</button>` : ""}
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
        ${currentUserIsAdmin ? `<button class="btn-delete" onclick="apagarCoca('${documento.id}')">Apagar</button>` : ""}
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

// --- FUNÇÕES EXCLUSIVAS DO ADM ---
window.apagarPlacar = async (id) => {
  if (confirm("Deseja apagar este placar?")) {
    await deleteDoc(doc(db, "placares", id));
  }
};

function carregarUsuariosADM() {
  onSnapshot(collection(db, "usuarios"), (snapshot) => {
    const lista = document.getElementById("users-list");
    lista.innerHTML = "";
    snapshot.forEach((documento) => {
      const u = documento.data();
      const emailExibido = (u.email || "").toLowerCase() === ADMIN_EMAIL.toLowerCase()
        ? mascararEmail(u.email)
        : u.email;
      const li = document.createElement("li");
      li.innerText = `👤 ${u.nome} (${emailExibido})`;
      lista.appendChild(li);
    });
  });
}