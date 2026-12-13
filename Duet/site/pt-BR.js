"use strict";
// Brazilian Portuguese. Each key is the English phrase exactly as written in the code.
// testes/i18n.cjs fails if a phrase is missing here or is no longer used.

const portuguese = {
  // Page and sidebar
  "Dueto · Conversation room": "Dueto · Sala de conversa",
  "Open menu": "Abrir menu",
  "Close menu": "Fechar menu",
  "New conversation": "Nova conversa",
  History: "Histórico",
  "Conversation history": "Histórico de conversas",
  "Delete?": "Apagar?",
  "Delete conversation": "Apagar conversa",
  "Delete conversation: {title}": "Apagar conversa: {title}",
  "Conversation deleted from Dueto.": "Conversa apagada do Dueto.",
  Connections: "Conexões",
  Settings: "Ajustes",
  "Shut down": "Desligar",
  Close: "Fechar",

  // ChatGPT tabs
  "Connect tabs": "Conectar abas",
  "Tabs connected": "Abas conectadas",
  "Connecting…": "Conectando…",
  Connected: "Conectado",
  Disconnected: "Desconectado",
  "Waiting for the reply": "Aguardando resposta",
  Speaking: "Falando",
  "Check the tab": "Conferir a aba",
  "Connected on another page": "Conectado em outra página",
  "ChatGPT tabs": "Abas do ChatGPT",
  "Checking the extension in this browser…": "Verificando a extensão neste navegador…",
  "Open ChatGPT in the background?": "Abrir o ChatGPT em segundo plano?",
  "Tabs to open: {n} ({names}).": "Abas que serão abertas: {n} ({names}).",
  "Dueto will write and send messages in these tabs, with the ChatGPT account signed in to this browser. This page stays in front, except for an instant when you turn on voice, which needs to show each tab once. If you don't allow it, nothing is opened.":
    "O Dueto vai escrever e enviar mensagens nessas abas, com a conta do ChatGPT conectada neste navegador. Esta página continua na frente, menos por um instante ao ligar a voz, que precisa mostrar cada aba uma vez. Se você não autorizar, nada será aberto.",
  "Don't allow": "Não autorizar",
  "Allow and connect": "Autorizar e conectar",
  "No ChatGPT tab was opened.": "Nenhuma aba do ChatGPT foi aberta.",
  "ChatGPT tabs connected in the background.": "Abas do ChatGPT conectadas em segundo plano.",
  "View tab": "Ver aba",
  Disconnect: "Desconectar",
  "Nobody at the table uses ChatGPT web. Click a face and choose it as the model.":
    "Ninguém na mesa usa o ChatGPT web. Clique num rosto e escolha essa opção como modelo.",
  "The tab was disconnected. Connect it again to continue.":
    "A aba foi desconectada. Conecte de novo para continuar.",

  // Installing the extension
  "To talk to ChatGPT, Dueto needs its extension in this browser.":
    "Para falar com o ChatGPT, o Dueto precisa da extensão dele neste navegador.",
  "Open the Extensions page in Brave, Chrome or Edge and turn on Developer mode.":
    "Abra a página Extensões do Brave, Chrome ou Edge e ative o Modo do desenvolvedor.",
  "Click Load unpacked and select this folder: {folder}":
    "Clique em Carregar sem compactação e selecione esta pasta: {folder}",
  "Click Load unpacked and select the folder below.":
    "Clique em Carregar sem compactação e selecione a pasta abaixo.",
  "Come back here and reload the page.": "Volte aqui e recarregue a página.",
  "Reload the page": "Recarregar a página",
  "This browser still has version {old} of the extension. On the browser's Extensions page, click reload ↻ on the Dueto card until version {version} appears. Then reload this page.":
    "Este navegador ainda está com a versão {old} da extensão. Na página Extensões do navegador, clique em recarregar ↻ no cartão do Dueto até aparecer a versão {version}. Depois recarregue esta página.",

  // Second-account page
  "Second account · Dueto": "Segunda conta · Dueto",
  "Connect a second account": "Conectar uma segunda conta",
  "Install the extension": "Instalar a extensão",
  "Use this page in another browser profile, signed in to another ChatGPT account. Keep it open.":
    "Use esta página em outro perfil do navegador, conectado a outra conta do ChatGPT. Mantenha-a aberta.",
  "Tabs in this browser": "Abas deste navegador",
  "Connect only the chats that will use this account. The letter of each participant appears when you click their face in the room.":
    "Conecte só os chats que vão usar esta conta. A letra de cada participante aparece ao clicar no rosto dele, na sala.",
  "Open all chats": "Abrir todos os chats",
  "One more chat": "Mais um chat",
  "Connect here": "Conectar aqui",
  "Unlock voice": "Liberar a voz",
  "Voice unlocked. Go back to the room and turn on the waves button.":
    "Voz liberada. Volte à sala e ligue o botão de ondas.",
  "Open the room": "Abrir a sala",

  // Top bar and message box
  Preparing: "Preparando",
  "Shut off": "Desligado",
  "In conversation": "Em conversa",
  Pausing: "Pausando",
  Paused: "Em pausa",
  "On hold": "Em espera",
  "{n} turn": "{n} turno",
  "{n} turns": "{n} turnos",
  "What will they talk about?": "Sobre o que eles vão conversar?",
  "Conversation messages": "Mensagens da conversa",
  "Message for the conversation": "Mensagem para a conversa",
  "Write the first message": "Escreva a primeira mensagem",
  "Step in secretly": "Intervir em segredo na conversa",
  "{name} speaks first. Click a face to edit.": "{name} fala primeiro. Clique num rosto para editar.",
  "The table is waiting for you to send.": "A mesa espera você enviar.",
  "What you send joins {name}'s speech, without the others knowing.":
    "O que você enviar entra na fala de {name}, sem os outros saberem.",
  "Start the conversation": "Iniciar conversa",
  "Step in and continue": "Intervir e continuar",
  "Continue the conversation": "Continuar conversa",
  Continue: "Continuar",
  Pause: "Pausar",
  "No limit": "Sem limite",
  "until you pause": "até você pausar",
  "turns per sequence": "turnos por sequência",
  "turn per sequence": "turno por sequência",
  "You: ": "Você: ",
  "You added": "Você acrescentou",
  Thinking: "Pensando",

  // Table
  Add: "Adicionar",
  "{n} of 8": "{n} de 8",
  "Edit {name}": "Editar {name}",
  "Thinking…": "Pensando…",
  "Replying…": "Respondendo…",
  Listening: "Ouvindo",
  "Needs attention": "Precisa de atenção",
  "Speaks next": "Próximo a falar",
  "Opens the conversation": "Abre a conversa",

  // Notices
  "The browser could not save the history. The session continues in this tab.":
    "O navegador não conseguiu salvar o histórico. A sessão continua nesta aba.",
  "This tab's history is only in memory.": "O histórico desta aba está apenas na memória.",
  "Sequence finished: {n} turn.": "Sequência concluída: {n} turno.",
  "Sequence finished: {n} turns.": "Sequência concluída: {n} turnos.",
  "{name}'s model is unavailable. Click their face to choose another one.":
    "O modelo de {name} está indisponível. Clique no rosto dele para escolher outro.",
  "The model's reply came back empty.": "A resposta do modelo ficou vazia.",
  "The reply in progress will finish before the pause.":
    "A resposta em andamento será concluída antes da pausa.",
  "Conversation paused.": "Conversa pausada.",
  "Conversation paused to edit {name}.": "Conversa pausada para editar {name}.",
  "{name} left the table.": "{name} saiu da mesa.",
  "Dueto is off and the tabs are disconnected. Open Iniciar.cmd to come back.":
    "Dueto desligado e abas desconectadas. Abra Iniciar.cmd para voltar.",
  "Could not shut down.": "Não foi possível desligar.",

  // Voice
  "Voice conversation": "Conversa por voz",
  "The voice comes from the ChatGPT tabs. Choose ChatGPT web as someone's model.":
    "A voz vem das abas do ChatGPT. Escolha ChatGPT web como modelo de alguém na mesa.",
  "Voice conversation on, with ChatGPT's own voice.": "Conversa por voz ligada, com a voz do ChatGPT.",
  "Voice conversation on. Only participants using ChatGPT web speak.":
    "Conversa por voz ligada. Só fala quem usa ChatGPT web.",
  "Voice conversation off.": "Conversa por voz desligada.",

  // Connections dialog
  "ChatGPT web": "ChatGPT web",
  "Each participant gets a ChatGPT tab, opened in the background with your permission.":
    "Cada participante ganha uma aba do ChatGPT, aberta em segundo plano com a sua autorização.",
  "To use a second account, open this address in another browser profile: {address}":
    "Para usar uma segunda conta, abra este endereço em outro perfil do navegador: {address}",
  "ChatGPT through Codex": "ChatGPT pelo Codex",
  "Uses the CLI login on this computer. The catalogue models appear when you click a face. Access depends on your account.":
    "Usa o login da CLI neste computador. Os modelos do catálogo aparecem ao clicar em cada rosto. O acesso depende da sua conta.",
  "OpenAI API": "API da OpenAI",
  "Environment key found. The text models returned by the API appear in the selector.":
    "Chave de ambiente detectada. Os modelos de texto retornados pela API aparecem no seletor.",
  "To use your key, set OPENAI_API_KEY in the environment and restart the program. The API is billed separately.":
    "Para usar sua chave, defina OPENAI_API_KEY no ambiente e reinicie o programa. A cobrança da API é separada.",

  // Settings dialog
  Language: "Idioma",
  "Button and animation sounds": "Sons de botões e animações",
  "Name, prompt, face and model belong to each participant: click their face at the table.":
    "Nome, prompt, carinha e modelo ficam em cada participante: clique no rosto dele na mesa.",
  "Start over": "Começar do zero",
  "Deletes every conversation, participant, prompt and setting in this browser. It cannot be undone. The conversations on the ChatGPT site stay there.":
    "Apaga todas as conversas, participantes, prompts e ajustes deste navegador. Não dá para desfazer. As conversas no site do ChatGPT continuam lá.",
  "Really delete everything?": "Apagar tudo mesmo?",

  // Participant dialog
  Name: "Nome",
  "Initial prompt": "Prompt inicial",
  "Who they are, what they defend, how they talk. E.g.: you are a stubborn Italian chef.":
    "Quem ele é, o que defende, como fala. Ex.: você é um chef italiano teimoso.",
  Face: "Carinha",
  Colour: "Cor",
  Model: "Modelo",
  "On the second-account page, this is Chat {side}.": "Na página da segunda conta, este é o Chat {side}.",
  "Remove from the table": "Tirar da mesa",
  "Really remove?": "Tirar mesmo?",
  Done: "Concluir",
  "ChatGPT account · Codex": "Conta ChatGPT · Codex",
  "In the browser": "No navegador",
  Unavailable: "Indisponível",
  "ChatGPT web · automatic": "ChatGPT web · automático",
  "{name} · unavailable": "{name} · indisponível",
  Antenna: "Antena",
  Curl: "Cachinho",
  Cat: "Gato",
  Bear: "Urso",
  Cloud: "Nuvem",
  Drop: "Gota",
  Crystal: "Cristal",
  Bunny: "Coelho",
  Green: "Verde",
  Orange: "Laranja",
  Blue: "Azul",
  Yellow: "Amarelo",
  Lilac: "Lilás",
  Pink: "Rosa",
  Turquoise: "Turquesa",
  Cream: "Creme",

  // Instructions sent to the GPTs
  "You are {name} in a conversation with {others}.": "Você é {name} em uma conversa com {others}.",
  "Each line arrives with the name of whoever said it.": "As falas chegam com o nome de quem falou.",
  "Reply only with your next line, without writing your name before it.":
    "Responda apenas com a sua próxima fala, sem escrever seu nome antes dela.",
  "From now on, follow these instructions.": "Daqui em diante, siga estas instruções.",
  "In your last line, you also said: {text}": "Na sua última fala, você também disse: {text}",
  "Continue the conversation.": "Continue a conversa.",

  // Errors from the server (dueto.py, modelos.py, ponte.py)
  "Local server unavailable. Restart Dueto.": "Servidor local indisponível. Reinicie o Dueto.",
  "Invalid host.": "Host inválido.",
  "Invalid origin.": "Origem inválida.",
  "Not found.": "Recurso não encontrado.",
  "Invalid request.": "Requisição inválida.",
  "The conversation is too long. Start a new one.":
    "A conversa excedeu o tamanho aceito. Abra uma nova conversa.",
  "The model took too long to reply. Try again or change the model.":
    "O modelo demorou a responder. Tente retomar ou troque o modelo.",
  "Set OPENAI_API_KEY in the environment and restart Dueto.":
    "Defina OPENAI_API_KEY no ambiente e reinicie o Dueto.",
  "OpenAI ({code}). Check the API key.": "OpenAI ({code}). Verifique a chave da API.",
  "OpenAI ({code}). Check the quota or try again later.":
    "OpenAI ({code}). Verifique a cota ou tente novamente mais tarde.",
  "OpenAI ({code}). Check your access to the model.": "OpenAI ({code}). Verifique o acesso ao modelo.",
  "OpenAI ({code}). Check the model and the size of the conversation.":
    "OpenAI ({code}). Confira o modelo e o tamanho da conversa.",
  "OpenAI ({code}). Choose another model from your account.":
    "OpenAI ({code}). Escolha outro modelo da sua conta.",
  "OpenAI ({code}). Try again.": "OpenAI ({code}). Tente novamente.",
  "Could not reach OpenAI. Check your network.": "Falha na conexão com a OpenAI. Confira sua rede.",
  "Codex catalogue unavailable. Check the installation and the login.":
    "Catálogo do Codex indisponível. Confira a instalação e o login.",
  "To use Codex automatically, install the CLI and run codex login.":
    "Para usar o Codex automático, instale a CLI e execute codex login.",
  "Invalid model.": "Modelo inválido.",
  "The message history is invalid.": "O histórico de mensagens é inválido.",
  "The API did not finish the reply. Try a shorter message or another model.":
    "A API não concluiu a resposta. Tente uma mensagem menor ou outro modelo.",
  "Codex did not finish the turn. Check the login, the quota or the model. {detail}":
    "O Codex não concluiu o turno. Verifique o login, a cota ou o modelo. {detail}",
  "Connection unavailable. Choose a model from the list.":
    "Conexão indisponível. Escolha um modelo da lista.",
  "Chat {side} is already connected on another page. Disconnect it there first.":
    "Chat {side} já está conectado em outra página. Desconecte lá primeiro.",
  "Invalid link.": "Vínculo inválido.",
  "The link expired. Connect the tab again.": "O vínculo expirou. Conecte a aba de novo.",
  "The tab did not return a reply.": "A aba não retornou uma resposta.",
  "This turn has ended or is unknown.": "Turno encerrado ou desconhecido.",
  "Invalid room.": "Identificação da sala inválida.",
  "Chat {side} is disconnected. Click Connect tabs in the sidebar.":
    "Chat {side} desconectado. Clique em Conectar abas, no menu lateral.",
  "This tab already has a turn in progress.": "Já existe um turno em andamento nesta aba.",
  "The tab was disconnected during the turn.": "A aba foi desvinculada durante o turno.",
  "The tab took too long to reply. Check it. If the message was already sent, disconnect and connect again before retrying.":
    "A aba demorou a responder. Confira a aba. Se a mensagem já foi enviada, desconecte e conecte de novo antes de tentar outra vez.",

  // Errors from the extension
  "The extension did not answer. Check that it is installed and look at the ChatGPT tab.":
    "A extensão não respondeu. Confira a instalação e a aba do ChatGPT.",
  "Extension unavailable. Reload this page.": "Extensão indisponível. Recarregue esta página.",
  "The ChatGPT tab did not load. Check the login, the connection and the extension's access to the site.":
    "A aba do ChatGPT não carregou. Confira o login, a conexão e o acesso da extensão ao site.",
  "The previous message was not confirmed. Disconnect the tab and connect again to continue.":
    "O envio anterior ficou sem confirmação. Desconecte a aba e conecte de novo para retomar.",
  "The tab was closed or reloaded during the reply.": "A aba foi fechada ou recarregada durante a resposta.",
  "The tab was closed or reloaded during the speech.": "A aba foi fechada ou recarregada durante a fala.",
  "Some tabs did not accept sound. Click once inside each ChatGPT tab and try again.":
    "Algumas abas não aceitaram o som. Clique uma vez dentro de cada aba do ChatGPT e tente de novo.",
  "Invalid channel.": "Canal inválido.",
  "Invalid action.": "Ação inválida.",
  "The tab lost its link. Disconnect and connect again.":
    "A aba perdeu o vínculo. Desconecte e conecte novamente.",
  "This tab has not spoken in this conversation yet.": "A aba ainda não falou nesta conversa.",
  "The tab is busy.": "A aba está ocupada.",
  "The tab moved to another conversation. Disconnect it and connect again.":
    "A aba mudou de conversa. Desconecte e conecte de novo.",
  "Open the tab, sign in to ChatGPT and check that the message box is available.":
    "Abra a aba, entre no ChatGPT e confira se o campo de mensagem está disponível.",
  "The tab is already writing a reply.": "A aba já está gerando uma resposta.",
  "The tab's history changed. Disconnect it and connect again to continue with the room's context.":
    "O histórico da aba mudou. Desconecte e conecte de novo para retomar com o contexto da sala.",
  "There is a draft in the tab. Save or remove it before continuing.":
    "Há um rascunho na aba. Preserve ou remova o texto antes de continuar.",
  "The ChatGPT editor did not accept the message.": "O editor do ChatGPT não aceitou a mensagem.",
  "The Send button is not available in the tab.": "O botão Enviar não está disponível na aba.",
  "The tab did not confirm that the message was sent.": "O envio não foi confirmado pela aba.",
  "Another message was sent in the tab during the turn.":
    "Outra mensagem foi enviada na aba durante o turno.",
  "The tab did not confirm a final reply. Check whether ChatGPT showed a limit, an error or a login request.":
    "A aba não confirmou uma resposta final. Confira se o ChatGPT exibiu um limite, erro ou pedido de login.",
  "The tab did not show the read-aloud button.": "A aba não mostrou o botão Ler em voz alta.",
  "The browser blocked this tab's voice. Click Continue to unlock it. On the second-account page, use Unlock voice.":
    "O navegador bloqueou a voz desta aba. Clique em Continuar para liberar. Na página da segunda conta, use Liberar a voz.",
};
