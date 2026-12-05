/**
 * Solara 桌面歌词（Document Picture-in-Picture）
 * 在置顶小窗口里实时显示当前歌词行，仅 Chrome / Edge 支持。
 * 注意：requestWindow 必须在用户手势（点击按钮）中直接调用，中间不能插入异步等待。
 */

let pipWindow = null;
let pipElements = null;
let lastRendered = null;
let onCloseCallback = null;

export function isPipLyricsSupported() {
    return typeof window !== "undefined" && "documentPictureInPicture" in window;
}

export function isPipLyricsOpen() {
    return Boolean(pipWindow && !pipWindow.closed);
}

export function onPipLyricsClose(callback) {
    onCloseCallback = typeof callback === "function" ? callback : null;
}

function songLabel(state) {
    const song = state ? state.currentSong : null;
    if (!song) return "";
    const name = song.name || "";
    const artist = Array.isArray(song.artist)
        ? song.artist.join(" / ")
        : (song.artist || "");
    return [name, artist].filter(Boolean).join(" - ");
}

function currentLines(state) {
    const lines = state && Array.isArray(state.lyricsData) ? state.lyricsData : [];
    const index = state && typeof state.currentLyricLine === "number" ? state.currentLyricLine : -1;
    return {
        song: songLabel(state),
        prev: index > 0 && lines[index - 1] ? lines[index - 1].text : "",
        current: index >= 0 && lines[index] ? lines[index].text : "",
        next: index >= 0 && lines[index + 1] ? lines[index + 1].text : "",
        hasLyrics: lines.length > 0,
    };
}

function renderPip(state) {
    if (!pipWindow || pipWindow.closed || !pipElements) return;
    const view = currentLines(state);
    const key = [view.song, view.prev, view.current, view.next, view.hasLyrics].join("");
    if (key === lastRendered) return;
    lastRendered = key;
    pipElements.song.textContent = view.song;
    pipElements.prev.textContent = view.prev;
    pipElements.current.textContent = view.hasLyrics ? (view.current || "♪") : "暂无歌词";
    pipElements.next.textContent = view.next;
}

export function updatePipLyrics(state) {
    renderPip(state);
}

export async function openPipLyrics(state) {
    if (!isPipLyricsSupported()) {
        return { ok: false, reason: "unsupported" };
    }
    if (isPipLyricsOpen()) {
        renderPip(state);
        return { ok: true };
    }
    try {
        pipWindow = await window.documentPictureInPicture.requestWindow({
            width: 560,
            height: 200,
        });
    } catch (error) {
        pipWindow = null;
        return { ok: false, reason: "denied" };
    }

    const doc = pipWindow.document;
    doc.title = "Solara 桌面歌词";
    const style = doc.createElement("style");
    style.textContent = [
        "* { box-sizing: border-box; margin: 0; padding: 0; }",
        "html, body { height: 100%; }",
        "body { background: #000; color: #fff; font-family: -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif; display: flex; align-items: center; justify-content: center; overflow: hidden; }",
        ".pip-lyrics { width: 100%; padding: 18px 28px; text-align: center; }",
        ".pip-song { font-size: 13px; color: rgba(255,255,255,.55); margin-bottom: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }",
        ".pip-line { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.5; }",
        ".pip-prev, .pip-next { font-size: 15px; color: rgba(255,255,255,.45); min-height: 22px; }",
        ".pip-current { font-size: 30px; font-weight: 700; color: #fff; min-height: 45px; margin: 4px 0; }",
    ].join("\n");
    doc.head.appendChild(style);

    const wrap = doc.createElement("div");
    wrap.className = "pip-lyrics";
    const song = doc.createElement("div");
    song.className = "pip-song";
    const prev = doc.createElement("div");
    prev.className = "pip-line pip-prev";
    const current = doc.createElement("div");
    current.className = "pip-line pip-current";
    const next = doc.createElement("div");
    next.className = "pip-line pip-next";
    wrap.append(song, prev, current, next);
    doc.body.appendChild(wrap);
    pipElements = { song, prev, current, next };
    lastRendered = null;
    renderPip(state);

    pipWindow.addEventListener("pagehide", () => {
        pipWindow = null;
        pipElements = null;
        lastRendered = null;
        if (typeof onCloseCallback === "function") onCloseCallback();
    });
    return { ok: true };
}

export function closePipLyrics() {
    if (pipWindow && !pipWindow.closed) {
        pipWindow.close();
    }
    pipWindow = null;
    pipElements = null;
    lastRendered = null;
}
