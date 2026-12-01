import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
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

// 1. CONFIGURAÇÃO DO SEU FIREBASE (murure-clube)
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

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let isRegisterMode = false;
let currentUserIsAdmin = false;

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
  document.getElementById("auth-team").classList.toggle("hidden", !isRegisterMode);
};

window.handleAuth = async () => {
  const email = document.getElementById("auth-email").value.trim();
  const pass = document.getElementById("auth-pass").value;
  const name = document.getElementById("auth-name").value.trim();
  const team = document.getElementById("auth-team").value.trim() || "Sem time";

  try {
    if (isRegisterMode) {
      if (!name) return alert("Digite seu nome ou apelido!");
      const cred = await createUserWithEmailAndPassword(auth, email, pass);
      await setDoc(doc(db, "usuarios", cred.user.uid), {
        nome: name,
        time: team,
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
    document.getElementById("auth-section").classList.add("hidden");
    document.getElementById("app-section").classList.remove("hidden");
    document.getElementById("btn-logout").classList.remove("hidden");

    const userDoc = await getDoc(doc(db, "usuarios", user.uid));
    const nomeJogador = userDoc.exists() ? userDoc.data().nome : user.email;
    const timeJogador = userDoc.exists() && userDoc.data().time ? ` (${userDoc.data().time})` : "";
    document.getElementById("welcome-msg").innerText = `Olá, ${nomeJogador}${timeJogador}!`;

    if (user.email === ADMIN_EMAIL) {
      currentUserIsAdmin = true;
      document.getElementById("admin-panel").classList.remove("hidden");
      carregarUsuariosADM();
    } else {
      currentUserIsAdmin = false;
      document.getElementById("admin-panel").classList.add("hidden");
    }

    carregarPlacares();
    carregarGalerias();
  } else {
    document.getElementById("auth-section").classList.remove("hidden");
    document.getElementById("app-section").classList.add("hidden");
    document.getElementById("btn-logout").classList.add("hidden");
    document.getElementById("welcome-msg").innerText = "Visitante";
  }
});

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

// --- CONVERSÃO / COMPRESSÃO DE IMAGEM PARA O FIRESTORE ---
function arquivoParaBase64Comprimido(file, maxWidth = 700, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// --- ADICIONAR FOTO NAS GALERIAS ("melhores" OU "coca") ---
window.adicionarFotoGaleria = async (categoria) => {
  const isMelhores = categoria === "melhores";
  const tituloInput = document.getElementById(isMelhores ? "best-player-title" : "coca-winner-title");
  const timeInput = document.getElementById(isMelhores ? "best-player-team" : "coca-winner-team");
  const urlInput = document.getElementById(isMelhores ? "best-player-url" : "coca-winner-url");
  const fileInput = document.getElementById(isMelhores ? "best-player-file" : "coca-winner-file");

  const titulo = tituloInput.value.trim();
  const time = timeInput.value.trim() || "Time não informado";
  const urlTexto = urlInput.value.trim();
  const arquivo = fileInput.files[0];

  if (!titulo) return alert("Digite o título ou nome da foto!");
  if (!urlTexto && !arquivo) return alert("Cole o link da foto ou escolha uma imagem!");

  let imagemFinal = urlTexto;
  if (arquivo) {
    imagemFinal = await arquivoParaBase64Comprimido(arquivo);
  }

  const autor = auth.currentUser
    ? (auth.currentUser.email === ADMIN_EMAIL ? mascararEmail(auth.currentUser.email) : auth.currentUser.email)
    : "Jogador";

  await addDoc(collection(db, "galerias"), {
    categoria,
    titulo,
    time,
    imagem: imagemFinal,
    autor,
    data: new Date().toLocaleDateString("pt-BR")
  });

  tituloInput.value = "";
  timeInput.value = "";
  urlInput.value = "";
  fileInput.value = "";
  alert("Foto adicionada à galeria!");
};

// --- CARREGAR AS DUAS GALERIAS ---
function carregarGalerias() {
  onSnapshot(collection(db, "galerias"), (snapshot) => {
    const gridMelhores = document.getElementById("gallery-melhores");
    const gridCoca = document.getElementById("gallery-coca");
    if (!gridMelhores || !gridCoca) return;

    gridMelhores.innerHTML = "";
    gridCoca.innerHTML = "";

    snapshot.forEach((documento) => {
      const item = documento.data();
      const card = document.createElement("div");
      card.className = "gallery-card";
      card.innerHTML = `
        <img src="${item.imagem}" alt="${item.titulo}" style="width:100%; max-height:220px; object-fit:cover; border-radius:8px;">
        <strong>${item.titulo}</strong><br>
        <span>⚽ Time: ${item.time || "Não informado"}</span><br>
        <small>Por: ${item.autor} (${item.data})</small>
        ${currentUserIsAdmin ? `<br><button class="btn-delete" onclick="apagarFotoGaleria('${documento.id}')">Apagar</button>` : ""}
      `;

      if (item.categoria === "coca") {
        gridCoca.appendChild(card);
      } else {
        gridMelhores.appendChild(card);
      }
    });
  });
}

window.apagarFotoGaleria = async (id) => {
  if (confirm("Deseja apagar esta foto da galeria?")) {
    await deleteDoc(doc(db, "galerias", id));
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
      const timeExibido = u.time ? ` • Time: ${u.time}` : "";
      const li = document.createElement("li");
      li.innerText = `👤 ${u.nome}${timeExibido} (${emailExibido})`;
      lista.appendChild(li);
    });
  });
}