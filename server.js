
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const { randomUUID } = require("crypto");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

// Abre os arquivos da pasta public
app.use(express.static(path.join(__dirname, "public")));

// Armazenamento temporário
const usuarios = {};
const filas = {
    estudante: [],
    ouvinte: []
};

const sessoes = {};

const palavrasProibidas = [
    "idiota",
    "imbecil",
    "babaca",
    "burro",
    "burra",
    "otario",
    "otaria",
    "lixo"
];

const palavrasDeRisco = [
    "quero morrer",
    "quero me matar",
    "vou me matar",
    "tirar minha vida",
    "nao quero mais viver",
    "não quero mais viver",
    "acabar com tudo"
];

// Verifica palavras ofensivas
function verificarOfensa(mensagem) {
    const texto = mensagem.toLowerCase();

    return palavrasProibidas.some(palavra =>
        texto.includes(palavra)
    );
}

// Verifica mensagens de risco
function verificarRisco(mensagem) {
    const texto = mensagem.toLowerCase();

    return palavrasDeRisco.some(palavra =>
        texto.includes(palavra)
    );
}

// Remove usuário das filas
function removerDaFila(id) {
    filas.estudante = filas.estudante.filter(
        usuario => usuario !== id
    );

    filas.ouvinte = filas.ouvinte.filter(
        usuario => usuario !== id
    );
}

// Encerra uma conversa e apaga seu histórico
function encerrarSessao(idSessao) {
    const sessao = sessoes[idSessao];

    if (!sessao) return;

    sessao.mensagens = [];

    sessao.usuarios.forEach(id => {
        const usuario = usuarios[id];

        if (usuario) {
            usuario.sessao = null;
        }

        const conectado = io.sockets.sockets.get(id);

        if (conectado) {
            conectado.leave(idSessao);

            conectado.emit("sessaoEncerrada",
                "A conversa foi encerrada. O histórico foi apagado."
            );
        }
    });

    delete sessoes[idSessao];
}

// Conecta usuários
io.on("connection", socket => {

    usuarios[socket.id] = {
        identificador: randomUUID(),
        tipo: null,
        sessao: null
    };

    console.log("Novo usuário conectado.");

    // Escolha do tipo de usuário
    socket.on("entrar", tipo => {

        if (tipo !== "estudante" && tipo !== "ouvinte") {
            return;
        }

        removerDaFila(socket.id);

        usuarios[socket.id].tipo = tipo;

        const outroTipo =
            tipo === "estudante" ? "ouvinte" : "estudante";

        if (filas[outroTipo].length > 0) {

            const outroUsuario = filas[outroTipo].shift();

            const idSessao = randomUUID();

            sessoes[idSessao] = {
                usuarios: [socket.id, outroUsuario],
                mensagens: []
            };

            usuarios[socket.id].sessao = idSessao;
            usuarios[outroUsuario].sessao = idSessao;

            socket.join(idSessao);

            const outroSocket =
                io.sockets.sockets.get(outroUsuario);

            if (outroSocket) {
                outroSocket.join(idSessao);

                socket.emit("pareado");
                outroSocket.emit("pareado");
            }

        } else {

            filas[tipo].push(socket.id);

            socket.emit("aguardando");
        }
    });

    // Envio de mensagens
    socket.on("mensagem", mensagem => {

        const usuario = usuarios[socket.id];

        if (!usuario || !usuario.sessao) return;

        if (typeof mensagem !== "string") return;

        mensagem = mensagem.trim();

        if (!mensagem || mensagem.length > 1000) return;

        if (verificarOfensa(mensagem)) {
            socket.emit(
                "mensagemBloqueada",
                "Sua mensagem contém palavras ofensivas."
            );
            return;
        }

        const sessao = sessoes[usuario.sessao];

        if (!sessao) return;

        const dados = {
            texto: mensagem,
            autor: socket.id,
            horario: new Date().toLocaleTimeString("pt-BR")
        };

        sessao.mensagens.push(dados);

        io.to(usuario.sessao).emit("receberMensagem", dados);

        // Alerta de risco
        if (verificarRisco(mensagem)) {

            socket.emit("alertaRisco",
                "Percebemos que você pode estar passando por um momento difícil. Você não está sozinho(a). O CVV oferece apoio gratuito pelo telefone 188, 24 horas, ou pelo chat em cvv.org.br. Se estiver em perigo imediato, procure um adulto de confiança ou um serviço de emergência."
            );

            sessao.usuarios.forEach(id => {
                if (id !== socket.id) {
                    io.to(id).emit("orientacaoOuvinte",
                        "A outra pessoa pode estar passando por um momento delicado. Escute sem julgar e incentive a busca por apoio profissional."
                    );
                }
            });
        }
    });

    // Encerramento manual
    socket.on("encerrar", () => {

        const usuario = usuarios[socket.id];

        if (usuario && usuario.sessao) {
            encerrarSessao(usuario.sessao);
        } else {
            removerDaFila(socket.id);

            socket.emit(
                "sessaoEncerrada",
                "Você saiu da fila de espera."
            );
        }
    });

    // Desconexão
    socket.on("disconnect", () => {

        const usuario = usuarios[socket.id];

        if (usuario && usuario.sessao) {
            encerrarSessao(usuario.sessao);
        }

        removerDaFila(socket.id);

        delete usuarios[socket.id];

        console.log("Usuário desconectado.");
    });
});

// Inicialização do servidor
server.listen(PORT, "0.0.0.0", () => {
    console.log("Entre Nós funcionando na porta " + PORT);
});