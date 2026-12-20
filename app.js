import { Chess } from "https://cdn.jsdelivr.net/npm/chess.js@1.4.0/dist/esm/chess.js";

const $ = (id) => document.getElementById(id);
const socket = io();
const ChessGame = Chess;
let nickname = "";
let selectedLevel = 1;
let game = new ChessGame();
let selectedSquare = null;
let mode = "solo";
let roomCode = "";
let myColor = "w";
let aiBusy = false;
let history = [];
let audio = null;
let musicOn = false;

const views = ["welcome","menu","solo","multi","learn","progress","game"];
function show(view) {
  views.forEach(v => $(v).classList.toggle("hidden", v !== view));
  window.scrollTo({top:0,behavior:"smooth"});
}
$("nicknameForm").addEventListener("submit", e => {
  e.preventDefault();
  nickname = $("nickname").value.trim().slice(0,18) || "Joueur";
  $("helloName").textContent = nickname + " !";
  show("menu");
});
$("homeLink").onclick = e => { e.preventDefault(); show(nickname ? "menu" : "welcome"); };
document.querySelectorAll("[data-view]").forEach(b => b.onclick = () => {
  if (b.dataset.view === "solo") show("solo");
  if (b.dataset.view === "multi") show("multi");
  if (b.dataset.view === "learn") show("learn");
  if (b.dataset.view === "progress") show("progress");
});
document.querySelectorAll("[data-back]").forEach(b => b.onclick = () => show("menu"));

const levelNames = ["Très facile","Facile","Facile +","Débutant","Intermédiaire","Intermédiaire +","Difficile","Très difficile","Expert","Maître"];
function renderLevels() {
  $("levels").innerHTML = "";
  levelNames.forEach((name,i) => {
    const b = document.createElement("button");
    b.className = "level" + (selectedLevel === i+1 ? " selected" : "");
    b.innerHTML = `<span class="level-num">${i+1}</span><span><strong>${name}</strong><small>${i<2?"Pour découvrir":i<5?"Pour progresser":i<8?"Pour se challenger":"Pour les experts"}</small></span>`;
    b.onclick = () => { selectedLevel = i+1; renderLevels(); };
    $("levels").appendChild(b);
  });
}
renderLevels();
$("progressLevels").innerHTML = levelNames.map((n,i)=>`<div>♟ Niveau ${i+1} · ${n}</div>`).join("");

$("startSolo").onclick = () => {
  mode = "solo"; roomCode = ""; myColor = "w"; game = new ChessGame(); history = [];
  $("gameMode").textContent = `MODE SOLO · NIVEAU ${selectedLevel}`;
  $("gameTitle").textContent = "À toi de jouer !";
  $("blackPlayer").textContent = "♚ Ordinateur";
  $("whitePlayer").textContent = `♔ ${nickname}`;
  show("game"); renderBoard(); updateStatus();
};
$("createRoom").onclick = () => socket.emit("createRoom", {nickname}, result => {
  if (!result.ok) return $("multiMessage").textContent = result.error || "Impossible de créer la partie.";
  enterRoom(result);
});
$("joinRoom").onclick = () => socket.emit("joinRoom", {nickname, code:$("joinCode").value}, result => {
  if (!result.ok) return $("multiMessage").textContent = result.error;
  enterRoom(result);
});
function enterRoom(result) {
  mode = "multi"; roomCode = result.code; myColor = result.color;
  game = new ChessGame(result.fen); history = [];
  $("multiMessage").textContent = "";
  $("roomInfo").classList.remove("hidden");
  $("roomInfo").innerHTML = `<strong>Code de la partie</strong><div class="room-code">${roomCode}</div><p>Partage ce code avec ton camarade.</p>`;
  $("gameMode").textContent = "MULTIJOUEUR · " + roomCode;
  $("gameTitle").textContent = "Partie avec un camarade";
  updatePlayers(result.players);
  show("game"); renderBoard(); updateStatus();
}
function updatePlayers(players={}) {
  $("whitePlayer").textContent = "♔ " + (players.w?.nickname || (myColor==="w"?nickname:"En attente"));
  $("blackPlayer").textContent = "♚ " + (players.b?.nickname || (myColor==="b"?nickname:"En attente d'un joueur"));
}
socket.on("roomUpdate", data => {
  updatePlayers(data.players);
  if (data.message) $("gameStatus").textContent = data.message;
});
socket.on("gameState", state => {
  game = new ChessGame(state.fen);
  selectedSquare = null; renderBoard(); updateStatus();
});

function renderBoard() {
  const board = $("board"); board.innerHTML = "";
  const rows = myColor === "b" && mode === "multi" ? [...Array(8).keys()].reverse() : [...Array(8).keys()];
  const cols = myColor === "b" && mode === "multi" ? [...Array(8).keys()].reverse() : [...Array(8).keys()];
  const symbols = {k:"♚",q:"♛",r:"♜",b:"♝",n:"♞",p:"♟",K:"♔",Q:"♕",R:"♖",B:"♗",N:"♘",P:"♙"};
  const targets = selectedSquare ? game.moves({square:selectedSquare,verbose:true}).map(m=>m.to) : [];
  rows.forEach(r => cols.forEach(c => {
    const file = "abcdefgh"[c], rank = 8-r, square = file+rank;
    const piece = game.get(square);
    const btn = document.createElement("button");
    btn.className = "square " + ((r+c)%2===0?"light":"dark");
    if (selectedSquare===square) btn.classList.add("selected");
    if (targets.includes(square)) btn.classList.add(piece?"capture":"target");
    btn.setAttribute("role","gridcell");
    btn.setAttribute("aria-label", square + (piece ? " " + piece.type : ""));
    if (piece) {
      btn.textContent = symbols[piece.color==="w"?piece.type.toUpperCase():piece.type];
      btn.classList.add(piece.color==="w"?"piece-white":"piece-black");
    }
    btn.onclick = () => onSquare(square);
    board.appendChild(btn);
  }));
}
function onSquare(square) {
  if (game.isGameOver() || aiBusy) return;
  if (mode==="multi" && game.turn()!==myColor) return;
  const piece = game.get(square);
  if (!selectedSquare) {
    if (piece && piece.color===game.turn()) { selectedSquare=square; renderBoard(); }
    return;
  }
  if (piece && piece.color===game.turn()) { selectedSquare=square; renderBoard(); return; }
  const legal = game.moves({square:selectedSquare,verbose:true}).filter(m=>m.to===square);
  if (!legal.length) { selectedSquare=null; renderBoard(); return; }
  let promotion = "q";
  if (legal.some(m=>m.promotion)) {
    const answer = prompt("Promotion : dame (d), tour (t), fou (f) ou cavalier (c) ?", "d");
    promotion = ({d:"q",t:"r",f:"b",c:"n"})[(answer||"d").toLowerCase()] || "q";
  }
  const from = selectedSquare; selectedSquare=null;
  if (mode==="multi") {
    socket.emit("makeMove",{from,to:square,promotion},result=>{
      if (!result.ok) $("gameStatus").textContent=result.error;
    });
  } else {
    history.push(game.fen());
    game.move({from,to:square,promotion});
    renderBoard(); updateStatus();
    if (!game.isGameOver()) setTimeout(makeAIMove,180);
  }
}
function updateStatus() {
  if (game.isCheckmate()) $("gameStatus").textContent = "Échec et mat ! " + (game.turn()==="w"?"Les noirs":"Les blancs") + " gagnent.";
  else if (game.isDraw()) $("gameStatus").textContent = "Partie nulle. Bien joué à tous les deux !";
  else $("gameStatus").textContent = (game.turn()==="w"?"Aux blancs":"Aux noirs") + " de jouer" + (game.isCheck()?" · Échec !":"");
}
$("newGame").onclick = () => {
  if (mode==="multi") { $("gameStatus").textContent = "Pour recommencer, crée une nouvelle partie depuis le menu."; return; }
  game = new ChessGame(); history=[]; selectedSquare=null; renderBoard(); updateStatus();
};
$("undoMove").onclick = () => {
  if (mode!=="solo" || !history.length || aiBusy) return;
  game = new ChessGame(history.pop()); selectedSquare=null; renderBoard(); updateStatus();
};

const values = {p:100,n:320,b:330,r:500,q:900,k:20000};
function evaluate(g) {
  let score=0;
  const board=g.board();
  for(let r=0;r<8;r++) for(let c=0;c<8;c++) {
    const p=board[r][c]; if(!p) continue;
    const sign=p.color==="w"?1:-1;
    const center=3.5-(Math.abs(3.5-c)+Math.abs(3.5-r))/2;
    score += sign*(values[p.type]+(p.type==="p"?(p.color==="w"?6-r:r-1)*7:center*4));
  }
  return score;
}
function minimax(g, depth, alpha, beta, maximizing) {
  if(depth===0 || g.isGameOver()) {
    if(g.isCheckmate()) return g.turn()==="w"?-100000:100000;
    return evaluate(g);
  }
  const moves=g.moves({verbose:true});
  if(maximizing) {
    let best=-Infinity;
    for(const m of moves) {g.move(m);best=Math.max(best,minimax(g,depth-1,alpha,beta,false));g.undo();alpha=Math.max(alpha,best);if(beta<=alpha)break;}
    return best;
  } else {
    let best=Infinity;
    for(const m of moves) {g.move(m);best=Math.min(best,minimax(g,depth-1,alpha,beta,true));g.undo();beta=Math.min(beta,best);if(beta<=alpha)break;}
    return best;
  }
}
function chooseAI() {
  const level=selectedLevel;
  const depth=level<=3?1:level<=7?2:3;
  const moves=game.moves({verbose:true});
  const scored=moves.map(m=>{
    game.move(m); const score=minimax(game,depth-1,-Infinity,Infinity,game.turn()==="w"); game.undo();
    return {m,score};
  });
  scored.sort((a,b)=>game.turn()==="b"?a.score-b.score:b.score-a.score);
  const mistakeChance=Math.max(0,0.65-level*0.065);
  if(Math.random()<mistakeChance) return scored[Math.floor(Math.random()*Math.min(scored.length,Math.max(2,11-level)))].m;
  return scored[0].m;
}
function makeAIMove() {
  if (mode!=="solo" || game.isGameOver() || game.turn()!=="b") return;
  aiBusy=true; $("gameStatus").textContent="L'ordinateur réfléchit…";
  setTimeout(()=>{
    const move=chooseAI();
    if(move) game.move({from:move.from,to:move.to,promotion:move.promotion||"q"});
    aiBusy=false; renderBoard(); updateStatus();
  },120);
}

// Petite boucle jazz originale synthétisée dans le navigateur : aucune piste commerciale.
const AudioContextClass = window.AudioContext || window.webkitAudioContext;
function startJazz() {
  if (!AudioContextClass) { $("musicToggle").textContent="♫ Audio non disponible"; return; }
  if (!audio) {
    const ctx = new AudioContextClass();
    const master=ctx.createGain(); master.gain.value=Number($("volume").value)/100*0.16; master.connect(ctx.destination);
    const notes=[261.63,329.63,392,493.88,440,392,329.63,293.66,349.23,440,523.25,440,392,329.63,293.66,261.63];
    let step=0;
    const play=(freq,duration,when,type="sine",gain=0.25)=>{
      const osc=ctx.createOscillator(), amp=ctx.createGain();
      osc.type=type; osc.frequency.setValueAtTime(freq,when);
      amp.gain.setValueAtTime(0.0001,when);
      amp.gain.exponentialRampToValueAtTime(gain,when+0.025);
      amp.gain.exponentialRampToValueAtTime(0.0001,when+duration);
      osc.connect(amp);amp.connect(master);osc.start(when);osc.stop(when+duration+0.03);
    };
    const tick=()=>{
      const now=ctx.currentTime;
      const melody=notes[step%notes.length];
      play(melody,0.28,now,"triangle",0.17);
      if(step%4===0){
        const roots=[130.81,110,146.83,98];
        const root=roots[Math.floor(step/4)%4];
        play(root,0.75,now,"sine",0.22);
        play(root*1.25,0.62,now+0.015,"triangle",0.08);
        play(root*1.5,0.62,now+0.03,"triangle",0.07);
      }
      if(step%2===1) play(1800,0.035,now+0.1,"sine",0.025);
      step++;
    };
    audio={ctx,master,timer:null,tick};
  }
  audio.ctx.resume();
  if (!audio.timer) { audio.tick(); audio.timer=setInterval(audio.tick,360); }
  musicOn=true; $("musicToggle").textContent="♫ Musique : marche"; $("musicToggle").setAttribute("aria-pressed","true");
}
function stopJazz() {
  if(audio?.timer){clearInterval(audio.timer);audio.timer=null;}
  musicOn=false;$("musicToggle").textContent="♫ Musique : arrêt";$("musicToggle").setAttribute("aria-pressed","false");
}
$("musicToggle").onclick=()=>musicOn?stopJazz():startJazz();
$("volume").oninput=()=>{if(audio)audio.master.gain.value=Number($("volume").value)/100*0.16;};
