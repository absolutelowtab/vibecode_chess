/* ============================================================
           ВИДЕО-АССЕТЫ
           ------------------------------------------------------------
           Замени пути на свои (относительные или абсолютные URL).
           Чем больше файлов — тем разнообразнее видео.
           Пример относительных путей — файлы лежат в папке ./videos/
           рядом с этим HTML.
           ============================================================ */
const VIDEO_ASSETS = [
    'edits/1st.mp4',
    'edits/2nd.mp4',
    'edits/3rd.mp4',
    'edits/4th.mp4',
    'edits/5th.mp4',
    'edits/6th.mp4',
    'edits/7th.mp4',
    'edits/8th.mp4',
    'edits/9th.mp4'
];

// Диапазон, через сколько ходов включать видео (включительно)
const VIDEO_INTERVAL_MIN = 2;
const VIDEO_INTERVAL_MAX = 5;

/* ============================================================
   ИСТОЧНИКИ ИКОНОК (в порядке приоритета)
   ============================================================ */
const PIECE_SOURCES = [
    {
        name: 'chesscom-classic',
        url: (code) => `https://images.chesscomfiles.com/chess-themes/pieces/classic/150/${code}.png`
    },
    {
        name: 'chesscom-neo',
        url: (code) => `https://images.chesscomfiles.com/chess-themes/pieces/neo/150/${code}.png`
    },
    {
        name: 'lichess-cburnett',
        url: (code) => {
            const color = code[0];
            const piece = code[1].toUpperCase();
            return `https://lichess1.org/assets/piece/cburnett/${color}${piece}.svg`;
        }
    }
];

function pieceUrl(code, sourceIndex = 0) {
    return PIECE_SOURCES[sourceIndex].url(code);
}

/* ============================================================
   Начальная расстановка (для отрисовки)
   ============================================================ */
const START_POSITION = [
    ['br', 'bn', 'bb', 'bq', 'bk', 'bb', 'bn', 'br'],
    ['bp', 'bp', 'bp', 'bp', 'bp', 'bp', 'bp', 'bp'],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    ['wp', 'wp', 'wp', 'wp', 'wp', 'wp', 'wp', 'wp'],
    ['wr', 'wn', 'wb', 'wq', 'wk', 'wb', 'wn', 'wr'],
];

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

/* ============================================================
   Инициализация chess.js
   ============================================================ */
const game = new Chess();

/* ============================================================
   Состояние для отрисовки
   ============================================================ */
let boardState = clonePosition(START_POSITION);
let selected = null;
let lastMove = null;
let flipped = false;

/* ============================================================
   Состояние видео-триггера
   ============================================================ */
let movesSinceVideo = 0;
let videoInterval = randomInt(VIDEO_INTERVAL_MIN, VIDEO_INTERVAL_MAX);

const boardEl = document.getElementById('board');
const statusEl = document.getElementById('status');

/* ============================================================
   Синхронизация boardState с chess.js
   ============================================================ */
function syncBoardFromGame() {
    const rawBoard = game.board();
    boardState = rawBoard.map(row =>
        row.map(piece => piece ? piece.color + piece.type : null)
    );
}

/* ============================================================
   Отрисовка доски
   ============================================================ */
function renderBoard() {
    boardEl.innerHTML = '';

    for (let displayRow = 0; displayRow < 8; displayRow++) {
        for (let displayCol = 0; displayCol < 8; displayCol++) {
            const row = flipped ? 7 - displayRow : displayRow;
            const col = flipped ? 7 - displayCol : displayCol;

            const square = document.createElement('div');
            const isLight = (row + col) % 2 === 0;
            square.className = 'square ' + (isLight ? 'light' : 'dark');
            square.dataset.row = row;
            square.dataset.col = col;

            if (displayCol === 0) {
                const rank = document.createElement('span');
                rank.className = 'coord rank-coord';
                rank.textContent = 8 - row;
                square.appendChild(rank);
            }
            if (displayRow === 7) {
                const file = document.createElement('span');
                file.className = 'coord file-coord';
                file.textContent = FILES[col];
                square.appendChild(file);
            }

            if (selected && selected.row === row && selected.col === col) {
                square.classList.add('selected');
            }
            if (lastMove) {
                const { from, to } = lastMove;
                if ((from.row === row && from.col === col) ||
                    (to.row === row && to.col === col)) {
                    square.classList.add('last-move');
                }
            }

            const pieceCode = boardState[row][col];
            if (pieceCode) {
                const img = document.createElement('img');
                img.className = 'piece';
                img.alt = pieceCode;
                img.draggable = false;
                img.crossOrigin = 'anonymous';

                let sourceIndex = 0;
                img.src = pieceUrl(pieceCode, sourceIndex);

                img.onerror = function handleError() {
                    sourceIndex++;
                    if (sourceIndex < PIECE_SOURCES.length) {
                        img.src = pieceUrl(pieceCode, sourceIndex);
                    } else {
                        img.style.display = 'none';
                        const fallback = document.createElement('span');
                        fallback.textContent = pieceGlyph(pieceCode);
                        fallback.style.fontSize = '2rem';
                        fallback.style.color = pieceCode[0] === 'w' ? '#fff' : '#111';
                        square.appendChild(fallback);
                    }
                };

                square.appendChild(img);
            }

            square.addEventListener('click', () => onSquareClick(row, col));
            boardEl.appendChild(square);
        }
    }

    updateStatus();
}

/* ============================================================
   Логика кликов — с проверкой правил через chess.js
   ============================================================ */
function onSquareClick(row, col) {
    if (game.game_over()) {
        updateStatus();
        return;
    }

    const clickedPiece = boardState[row][col];

    if (selected) {
        if (selected.row === row && selected.col === col) {
            selected = null;
            renderBoard();
            return;
        }

        const fromSquare = squareName(selected.row, selected.col);
        const toSquare = squareName(row, col);

        const move = game.move({
            from: fromSquare,
            to: toSquare,
            promotion: 'q'
        });

        if (move) {
            syncBoardFromGame();
            lastMove = {
                from: { row: selected.row, col: selected.col },
                to: { row, col }
            };
            selected = null;
            renderBoard();

            // Считаем ход и, если пора, показываем видео
            // (не запускаем, если игра уже завершена этим ходом)
            if (!game.game_over()) {
                maybePlayVideo();
            }
        } else {
            selected = null;
            renderBoard();
        }
        return;
    }

    if (clickedPiece && clickedPiece[0] === game.turn()) {
        selected = { row, col };
        renderBoard();
    }
}

/* ============================================================
   Логика показа видео
   ============================================================ */
function maybePlayVideo() {
    movesSinceVideo++;

    if (movesSinceVideo < videoInterval) {
        return;
    }

    // Порог достигнут — сбрасываем и играем видео
    movesSinceVideo = 0;
    videoInterval = randomInt(VIDEO_INTERVAL_MIN, VIDEO_INTERVAL_MAX);
    playRandomVideo();
}

function playRandomVideo() {
    if (!VIDEO_ASSETS.length) {
        console.warn('[video] Список VIDEO_ASSETS пуст — нечего показывать.');
        return;
    }
    const src = VIDEO_ASSETS[randomInt(0, VIDEO_ASSETS.length - 1)];
    showVideoModal(src);
}

function showVideoModal(src) {
    // Если модалка уже открыта — не плодим ещё одну
    if (document.querySelector('.video-modal')) return;

    const overlay = document.createElement('div');
    overlay.className = 'video-modal';
    overlay.innerHTML = `
        <div class="video-modal__inner">
          <button class="video-modal__close" aria-label="Закрыть видео"></button>
          <video src="${src}" playsinline preload="auto"></video>
        </div>
      `;
    document.body.appendChild(overlay);

    const video = overlay.querySelector('video');
    const closeBtn = overlay.querySelector('.video-modal__close');

    const close = () => {
        video.pause();
        video.removeAttribute('src');
        video.load();
        overlay.remove();
        document.removeEventListener('keydown', onKey);
    };

    const onKey = (e) => {
        if (e.key === 'Escape') close();
    };

    closeBtn.addEventListener('click', close);
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) close();
    });
    document.addEventListener('keydown', onKey);
    video.addEventListener('ended', close);

    // Пытаемся запустить со звуком, при отказе автоплея — без звука
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
            video.muted = true;
            video.play().catch(() => { });
        });
    }
}

/* ============================================================
   Статус игры
   ============================================================ */
function updateStatus() {
    if (game.game_over()) {
        if (game.in_checkmate()) {
            statusEl.textContent = `Мат! Победили ${game.turn() === 'w' ? 'чёрные' : 'белые'}`;
        } else if (game.in_stalemate()) {
            statusEl.textContent = 'Пат — ничья';
        } else if (game.in_threefold_repetition()) {
            statusEl.textContent = 'Ничья: троекратное повторение';
        } else if (game.insufficient_material()) {
            statusEl.textContent = 'Ничья: недостаточно материала';
        } else {
            statusEl.textContent = 'Игра окончена';
        }
        return;
    }

    if (selected) {
        const piece = boardState[selected.row][selected.col];
        statusEl.textContent = `Выбрана: ${pieceName(piece)}`;
    } else {
        const turnText = game.turn() === 'w' ? 'Ход белых' : 'Ход чёрных';
        statusEl.textContent = game.in_check() ? `${turnText} — ШАХ!` : turnText;
    }
}

function pieceName(code) {
    if (!code) return '';
    const names = {
        wp: 'пешка', wn: 'конь', wb: 'слон', wr: 'ладья', wq: 'ферзь', wk: 'король',
        bp: 'пешка', bn: 'конь', bb: 'слон', br: 'ладья', bq: 'ферзь', bk: 'король',
    };
    const color = code[0] === 'w' ? 'бел.' : 'чёрн.';
    return `${color} ${names[code]}`;
}

/* ============================================================
   Fallback-символы
   ============================================================ */
function pieceGlyph(code) {
    const glyphs = {
        wk: '♔', wq: '♕', wr: '♖', wb: '♗', wn: '♘', wp: '♙',
        bk: '♚', bq: '♛', br: '♜', bb: '♝', bn: '♞', bp: '♟',
    };
    return glyphs[code] || '?';
}

/* ============================================================
   Утилиты
   ============================================================ */
function clonePosition(pos) {
    return pos.map(row => row.slice());
}

function squareName(row, col) {
    return FILES[col] + (8 - row);
}

function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function resetGame() {
    game.reset();
    syncBoardFromGame();
    selected = null;
    lastMove = null;
    movesSinceVideo = 0;
    videoInterval = randomInt(VIDEO_INTERVAL_MIN, VIDEO_INTERVAL_MAX);
    renderBoard();
}

function flipBoard() {
    flipped = !flipped;
    renderBoard();
}

/* ============================================================
   Кнопки
   ============================================================ */
document.getElementById('resetBtn').addEventListener('click', resetGame);
document.getElementById('flipBtn').addEventListener('click', flipBoard);

/* ============================================================
   Запуск
   ============================================================ */
syncBoardFromGame();
renderBoard();