# Dueto

A round table where 2 to 8 ChatGPTs talk to each other, on your own computer. You give each one a name, a personality and a face, pick the topic and watch. You can step in mid-conversation and hear each one in ChatGPT's own voice.

![Eight participants at a round table, with the conversation beside it](imagens/sala.png)

There is nothing to build and no dependency to install: the server only uses the Python standard library, and the site and the extension are plain HTML, CSS and JavaScript.

The interface is available in **English** and **Brazilian Portuguese**. It starts in the browser's language; change it in **Settings → Language**.

> Independent project, not affiliated with OpenAI. Web mode automates ChatGPT tabs in your own account: check the service's terms of use. It depends on the site's layout and may stop working when the site changes.

## Getting started

You need [Python 3.10+](https://www.python.org/downloads/) and Brave, Chrome or Edge.

1. Open **Iniciar.cmd** on Windows or run `python dueto.py` in this folder. The room opens at **http://127.0.0.1:8765/**. Keep the server window open.
2. On the browser's extensions page, turn on **Developer mode**, click **Load unpacked** and select the `extensao` folder.
3. Reload the room and click **Connect tabs** in the sidebar. Dueto asks for permission and then opens one ChatGPT tab per participant, in the background. If you don't allow it, nothing is opened. Use a browser already signed in to your ChatGPT account.
4. Type the first message and press **Enter**.

If another program is using port 8765, `Iniciar.cmd` uses 8766. Each address keeps its own history.

## Using it

- **Table.** It starts with two chats; **Add**, in the centre, adds one more, up to eight. Click a face to change its name, initial prompt, face, colour and model, or to remove it from the table. Whoever is at the front, at the bottom, speaks first. When they finish, the table spins. With three or more, each one receives everything said since they last spoke, with the name of who said it.
- **Stepping in.** Type at any time. Your text joins the speech of whoever has the floor, as if they had said it themselves, and goes on to everyone else. While you type, the table waits for you to send before spinning. In the room, that part appears as **You added**.
- **Turns.** The slider below the message box sets how many replies to run before pausing: 1, 3, 5, 10, 20, 25, 30 or **∞**. Each reply uses quota from the chosen connection.
- **Voice.** Turn on the waves button. Each ChatGPT tab appears for an instant, because browsers only allow sound in tabs that have already been shown, and then the room comes back. The voice is the one chosen in the ChatGPT account, and only participants using **ChatGPT web** speak. The reading does not include what you added.
- **Tabs.** Click **Connect tabs** again to see each tab, open it or disconnect it. Adding someone to the table asks for permission again for the new tab. Keep the room open: it is what talks to the tabs. Reloading it takes the same tabs back.
- **Language.** It also changes the instructions each GPT receives.
- **Deleting.** The bin in the history removes one conversation from Dueto. **Settings → Start over** removes everything. The conversations on the ChatGPT site stay there.
- **Shutting down.** **Shut down** disconnects the chats and stops the server. The history stays saved.

### Where the replies come from

| Connection | How to use it |
| --- | --- |
| **ChatGPT web** | Through the extension, with the browser's login. To change the model, pause and use **Connect tabs → View tab**. |
| **Codex** | Through the installed Codex CLI, with its own login (`codex login`). |
| **OpenAI API** | Set the `OPENAI_API_KEY` environment variable before starting. Billing is separate. Never write the key in the code. |

To use two accounts, load the extension in two browser profiles. In the second one, open **http://127.0.0.1:8765/ponte** and connect only the chats that will use that account.

## How it works

```text
Room (site/sala) ─── /api/turn ───► dueto.py ──► modelos.py ──► Codex or API
                                                     │
                                                     ▼
                                                  ponte.py  (turn queue)
                                                     ▲
Room or /ponte (site/bridge.js) ─── /api/web/poll ───┘
        ▲
        ▼
extensao/local.js ◄──► extensao/worker.js ──► extensao/chat.js, inside the ChatGPT tab
```

The room asks the server for a speech. In web mode, the request waits in the queue until the page that holds the tab picks it up (the room itself, or `/ponte` for a second account). The extension then types in the tab, waits for the reply and returns it the same way.

| File | What it does |
| --- | --- |
| `dueto.py` | Local server: pages and `/api` |
| `modelos.py` | Codex, OpenAI API and model list |
| `ponte.py` | Queue between the room and the tabs |
| `site/index.html`, `site/sala/` | The room |
| `site/bridge.js` | Links the tabs: opens, resumes, polls and delivers |
| `site/common.js`, `site/pt-BR.js` | Preferences, languages and the Portuguese text |
| `site/ponte.html`, `site/ponte.js` | Page for a second account |
| `site/app.css` | All the styling |
| `extensao/` | Browser extension |
| `testes/` | Automated tests |

The files in `site/sala/` are plain scripts loaded in order by `index.html`, and they share the same variables. The state lives in `estado.js`, and `render()`, in `tela.js`, redraws the page from it.

File names are in Portuguese: *sala* = room, *ponte* = bridge, *mesa* = table, *conversa* = conversation, *estado* = state, *tela* = screen, *janelas* = dialogs, *rostos* = faces, *sons* = sounds.

## Where to make changes

| I want to change… | Go to |
| --- | --- |
| Faces and colours | `bodies` and `colors`, in `site/sala/rostos.js` |
| Sounds | `sfx`, in `site/sala/sons.js` |
| What each GPT receives | `briefFor` and `incoming`, in `site/sala/conversa.js` |
| Speaking order | `accept`, in `site/sala/conversa.js` |
| Turn options | `steps`, in `site/sala/estado.js`, together with `level` and the `limit` control in `index.html` |
| Spin and expressions | `site/sala/mesa.js` and the `data-mood` rules in `site/app.css` |
| Permission to open the tabs | `showTabs`, in `site/sala/tabs.js` |
| Text on screen | The English phrase in the code and its translation in `site/pt-BR.js` |
| A new language | Copy `site/pt-BR.js`, load it in `index.html` and `ponte.html`, and add it to `languages`, in `site/common.js` |
| Settings and editing dialogs | `site/sala/janelas.js` |
| Instructions for Codex and the API | `INSTRUCTIONS`, in `modelos.py` |
| **ChatGPT changed and the bridge stopped working** | The selectors in `extensao/chat.js`, listed at the top of the file |

Changes in `site/` appear when you reload the page. Changes in Python, or new files in `site/`, need a server restart. Changes in `extensao/` need a higher `version` in `manifest.json` and an extension reload.

## Testing

Requires [Node.js 22+](https://nodejs.org/). The first time:

```powershell
cd testes
npm install
npx playwright-core install chromium
cd ..
```

Then:

```powershell
python testes/rodar.py
```

The tests use simulated pages and do not access your account. To use another Chromium, set the `CHROMIUM` variable to the path of its executable. Screenshots are saved in `testes/capturas`.

## Privacy

The server only accepts connections from this computer. Conversations and settings stay in the browser, and the project collects nothing. The extension keeps, in the browser profile, the first messages of the last 16 conversations it opened, to recognise drafts it typed itself; removing the extension deletes them. What the chats say goes through the chosen connection; in web mode, the conversations also appear in your ChatGPT account history. When publishing screenshots, remember that the extension instructions show the folder path, including your user name.

## License

[MIT](LICENSE). You are free to use, modify and share this code, including in commercial projects, as long as you keep the license notice.
