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
  getDoc
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// 1. SUBSTITUA TODOS OS CAMPOS ABAIXO PELOS VALORES REAIS DO SEU APP WEB NO FIREBASE
const firebaseConfig = {
  apiKey: "AIzaSyD06ePdxkd7vEZWYhTjbLhgKZMFguoF1mU",
  authDomain: "murure-clube.firebaseapp.com",
  projectId: "murure-clube",
  storageBucket: "murure-clube.firebasestorage.app",
  messagingSenderId: "765276361878",
  appId: "1:765276361878:web:20aa5e626d54c2fd2adeb7",
  measurementId: "G-RJW2G9XFGC"
};

// 2. E-MAIL DO ADMINISTRADOR
const ADMIN_EMAIL = "seixask715@gmail.com";

function configPareceValida(cfg) {
  return (
    cfg &&
    typeof cfg.apiKey === "string" &&
    cfg.apiKey.trim().length > 10 &&
    !cfg.apiKey.includes("SUA_") &&
    !cfg.apiKey.includes("COLE_AQUI")
  );
}

const configOk = configPareceValida(firebaseConfig);
const app = configOk ? initializeApp(firebaseConfig) : null;
const auth = app ? getAuth(app) : null;
const db = app ? getFirestore(app) : null;

let isRegisterMode = false;
let currentUserIsAdmin = false;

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
  if (!configOk || !auth || !db) {
    alert("Configure primeiro os dados reais do seu aplicativo Web do Firebase no firebaseConfig dentro do script.js.");
    return;
  }

  const email = document.getElementById("auth-email").value.trim();
  const pass = document.getElementById("auth-pass").value;
  const name = document.getElementById("auth-name").value.trim();

  try {
    if (isRegisterMode) {
      if (!name) return alert("Digite seu nome ou apelido!");
      const cred = await createUserWithEmailAndPassword(auth, email, pass);
      await setDoc(doc(db, "usuarios", cred.user.uid), { nome: name, email: email });
    } else {
      await signInWithEmailAndPassword(auth, email, pass);
    }
  } catch (error) {
    alert("Erro: " + error.message);
  }
};

window.logout = () => {
  if (auth) signOut(auth);
};

if (auth) {
  onAuthStateChanged(auth, async (user) => {
    if (user) {
      document.getElementById("auth-section").classList.add("hidden");
      document.getElementById("app-section").classList.remove("hidden");
      document.getElementById("btn-logout").classList.remove("hidden");

      const userDoc = await getDoc(doc(db, "usuarios", user.uid));
      const nomeJogador = userDoc.exists() ? userDoc.data().nome : user.email;
      document.getElementById("welcome-msg").innerText = `Olá, ${nomeJogador}!`;

      if (user.email === ADMIN_EMAIL) {
        currentUserIsAdmin = true;
        document.getElementById("admin-panel").classList.remove("hidden");
        carregarUsuariosADM();
      } else {
        currentUserIsAdmin = false;
        document.getElementById("admin-panel").classList.add("hidden");
      }
      carregarPlacares();
    } else {
      document.getElementById("auth-section").classList.remove("hidden");
      document.getElementById("app-section").classList.add("hidden");
      document.getElementById("btn-logout").classList.add("hidden");
      document.getElementById("welcome-msg").innerText = "Visitante";
    }
  });
}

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
  if (!db) return alert("Firebase não configurado.");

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

// --- FUNÇÕES EXCLUSIVAS DO ADM ---
window.apagarPlacar = async (id) => {
  if (!db) return;
  if (confirm("Deseja apagar este placar?")) {
    await deleteDoc(doc(db, "placares", id));
  }
};

function carregarUsuariosADM() {
  onSnapshot(collection(db, "usuarios"), (snapshot) => {
    const lista = document.getElementById("users-list");
    lista.innerHTML = "";
    snapshot.forEach((docItem) => {
      const u = docItem.data();
      const li = document.createElement("li");
      li.innerText = `👤 ${u.nome} (${u.email})`;
      lista.appendChild(li);
    });
  });
}