// Store only a file selected by the player in this browser.
const player = new Audio();
player.loop = true;
let url = "",
  enabled = false,
  ready = false;
function play() {
  if (enabled && url && player.paused && !player.error)
    void player.play().catch(() => {});
}
function attach(file: File) {
  if (url) URL.revokeObjectURL(url);
  url = URL.createObjectURL(file);
  player.src = url;
  player.title = file.name;
  play();
}
const db = new Promise<IDBDatabase>((ok, fail) => {
  const req = indexedDB.open("apex-menu", 1);
  req.onupgradeneeded = () => req.result.createObjectStore("tracks");
  req.onsuccess = () => ok(req.result);
  req.onerror = () => fail(req.error);
});
db.then((d) => {
  const read = d.transaction("tracks").objectStore("tracks").get("menu");
  read.onsuccess = () => {
    if (read.result && !url) attach(read.result);
  };
}).catch(() => {});
// Local playlist is bundled at build time. Continue to support saved user audio.
const tracks = Object.entries(
  import.meta.glob<string>("./music/*.{mp3,ogg,wav,m4a,MP3}", {
    eager: true,
    query: "?url",
    import: "default",
  }),
).sort(([a], [b]) => a.localeCompare(b));
let index = 0;
if (tracks.length) {
  player.loop = tracks.length === 1;
  const select = () => {
    const [path, src] = tracks[index];
    url = src;
    player.src = src;
    player.title = path
      .split("/")
      .pop()!
      .replace(/^\d+\s+/, "")
      .replace(/\.[^.]+$/, "");
    play();
  };
  player.onended = () => {
    index = (index + 1) % tracks.length;
    select();
  };
  select();
}
export function menuSound(menu: boolean, level: number) {
  const next = menu && !document.hidden && level > 0;
  const volume = Math.min(1, Math.max(0, level / 100));
  if (player.volume !== volume) player.volume = volume;
  if (next !== enabled || !ready) {
    enabled = next;
    ready = true;
    if (enabled) play();
    else player.pause();
  }
}
export const currentSong = () =>
  player.error ? "Unsupported audio" : player.title;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    enabled = false;
    player.pause();
  }
});
addEventListener("pointerdown", play);
addEventListener("click", play);
addEventListener("keydown", play);
