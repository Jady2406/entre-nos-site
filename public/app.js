
const socket = io();

// Elementos da página
const inicio = document.getElementById("inicio");
const espera = document.getElementById("espera");
const conversa = document.getElementById("conversa");
const mensagens = document.getElementById("mensagens");
const avisos = document.getElementById("avisos");
const formMensagem = document.getElementById("formMensagem");
const campoMensagem = document.getElementById("campoMensagem");

let meuTipo = null;
let conectado = false;

// Verifica se os elementos existem
if (
    !inicio ||
    !espera ||
    !conversa ||
    !mensagens ||
    !avisos ||
    !formMensagem ||
    !campoMensagem
) {
    console.error("Erro: não foi possível encontrar todos os elementos do HTML.");
}

// Mostra uma tela e esconde as outras
function mostrarTela(tela) {
    inicio.classList.add("escondido");
    espera.classList.add("escondido");
    conversa.classList.add("escondido");

    tela.classList.remove("escondido");
}

// Mostra avisos na página
function mostrarAviso(texto) {
    avisos.textContent = texto;
    avisos.style.display = "block";
}

// Esconde avisos
function esconderAviso() {
    avisos.textContent = "";
    avisos.style.display = "none";
}

// Entrar como estudante ou ouvinte
window.entrarComo = function(tipo) {

    if (tipo !== "estudante" && tipo !== "ouvinte") {
        return;
    }

    if (!socket.connected) {
        mostrarAviso("Não foi possível conectar ao servidor. Tente novamente.");
        return;
    }

    meuTipo = tipo;

    esconderAviso();

    mensagens.innerHTML = "";

    mostrarTela(espera);

    socket.emit("entrar", tipo);

    console.log("Usuário entrou como:", tipo);
};

// Quando o servidor informar que está aguardando
socket.on("aguardando", () => {

    mostrarTela(espera);

    console.log("Aguardando outro participante...");
});

// Quando encontrar outra pessoa
socket.on("pareado", () => {

    if (!meuTipo) return;

    mostrarTela(conversa);

    mensagens.innerHTML = "";

    const titulo = document.querySelector("#conversa h2");

    if (meuTipo === "estudante") {
        titulo.textContent = "Conversa com um ouvinte";
    } else {
        titulo.textContent = "Conversa com um estudante";
    }

    mostrarAviso("Conexão realizada! Vocês já podem conversar. ♡");

    console.log("Participantes conectados!");
});

// Receber mensagens
socket.on("receberMensagem", (dados) => {

    if (!dados || typeof dados.texto !== "string") {
        return;
    }

    const mensagem = document.createElement("div");

    mensagem.classList.add("mensagem");

    const propria = dados.autor === socket.id;

    if (propria) {
        mensagem.classList.add("propria");
    }

    // Identificação sem revelar nomes
    const identificacao = document.createElement("strong");

    if (propria) {

        identificacao.textContent =
            meuTipo === "estudante"
                ? "Você • Estudante"
                : "Você • Ouvinte";

    } else {

        identificacao.textContent =
            meuTipo === "estudante"
                ? "Ouvinte • Pessoa que oferece apoio"
                : "Estudante • Pessoa que recebe apoio";
    }

    // Texto da mensagem
    const texto = document.createElement("p");

    texto.textContent = dados.texto;

    // Horário
    const horario = document.createElement("small");

    horario.textContent = dados.horario || "";

    mensagem.appendChild(identificacao);
    mensagem.appendChild(texto);
    mensagem.appendChild(horario);

    mensagens.appendChild(mensagem);

    mensagens.scrollTop = mensagens.scrollHeight;
});

// Enviar mensagens
formMensagem.addEventListener("submit", (evento) => {

    evento.preventDefault();

    const texto = campoMensagem.value.trim();

    if (!texto) {
        return;
    }

    if (!socket.connected) {
        mostrarAviso("Você perdeu a conexão com o servidor.");
        return;
    }

    if (!meuTipo) {
        mostrarAviso("Entre em uma conversa antes de enviar mensagens.");
        return;
    }

    socket.emit("mensagem", texto);

    campoMensagem.value = "";

    campoMensagem.focus();
});

// Mensagem bloqueada pelo servidor
socket.on("mensagemBloqueada", (texto) => {

    mostrarAviso(texto);
});

// Alerta de situação de risco
socket.on("alertaRisco", (texto) => {

    mostrarAviso(texto);
});

// Orientação para o ouvinte
socket.on("orientacaoOuvinte", (texto) => {

    mostrarAviso(texto);
});

// Encerrar conversa
window.encerrar = function() {

    if (!socket.connected) {
        mostrarAviso("Não foi possível encerrar pelo servidor. Atualize a página.");
        return;
    }

    socket.emit("encerrar");
};

// Quando a conversa terminar
socket.on("sessaoEncerrada", (texto) => {

    mostrarTela(inicio);

    mensagens.innerHTML = "";

    meuTipo = null;

    mostrarAviso(texto || "A conversa foi encerrada.");
});

// Quando conectar ao servidor
socket.on("connect", () => {

    conectado = true;

    console.log("Conectado ao servidor!");
});

// Quando perder a conexão
socket.on("disconnect", () => {

    conectado = false;

    meuTipo = null;

    mostrarTela(inicio);

    mensagens.innerHTML = "";

    mostrarAviso(
        "A conexão com o servidor foi interrompida. Atualize a página para tentar novamente."
    );

    console.log("Desconectado do servidor.");
});

// Erro de conexão
socket.on("connect_error", (erro) => {

    conectado = false;

    console.error("Erro de conexão:", erro.message);

    mostrarAviso(
        "Não conseguimos conectar ao servidor. Verifique se ele está funcionando."
    );
});

// Confirmação no console
console.log("Entre Nós carregado com sucesso! ♡");