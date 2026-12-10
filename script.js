if ("scrollRestoration" in history) history.scrollRestoration = "manual";

const rootElement = document.documentElement;
const inlineScrollBehavior = rootElement.style.scrollBehavior;
rootElement.style.scrollBehavior = "auto";
window.scrollTo(0, 0);
rootElement.style.scrollBehavior = inlineScrollBehavior;

const photoCards = document.querySelectorAll(".photo-card");
const revealItems = document.querySelectorAll(".story-passage");
const storyText = document.querySelector(".story-text");
const storyThreadPath = document.querySelector(".story-thread-progress");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const bookIntro = document.querySelector("#book-intro");
const openBookButton = document.querySelector("#open-photo-book");
const photoBook = document.querySelector("#photo-book");
const archiveContent = document.querySelector("#archive-content");
const archiveHeading = document.querySelector(".story-opening h1");

const isEditableTarget = (target) => target instanceof Element
  && Boolean(target.closest("input, textarea, select, [contenteditable]"));
const clipboardShortcuts = new Set(["a", "c", "v", "x"]);

["copy", "cut", "paste"].forEach((eventName) => {
  document.addEventListener(eventName, (event) => {
    if (!isEditableTarget(event.target)) event.preventDefault();
  });
});

document.addEventListener("keydown", (event) => {
  if (isEditableTarget(event.target)) return;
  const key = event.key.toLowerCase();
  const usesClipboardModifier = (event.ctrlKey || event.metaKey) && clipboardShortcuts.has(key);
  const usesLegacyClipboardShortcut = event.key === "Insert" && (event.ctrlKey || event.shiftKey);
  if (usesClipboardModifier || usesLegacyClipboardShortcut) event.preventDefault();
});

openBookButton.focus({ preventScroll: true });

function playBookOpeningSound() {
  if (!("AudioContext" in window)) return;

  const audioContext = new AudioContext();
  const duration = 1.05;
  const buffer = audioContext.createBuffer(1, Math.ceil(audioContext.sampleRate * duration), audioContext.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let index = 0; index < samples.length; index += 1) {
    const fade = 1 - index / samples.length;
    samples[index] = (Math.random() * 2 - 1) * fade;
  }

  const source = audioContext.createBufferSource();
  const filter = audioContext.createBiquadFilter();
  const volume = audioContext.createGain();
  const now = audioContext.currentTime;

  source.buffer = buffer;
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(780, now);
  filter.frequency.exponentialRampToValueAtTime(2400, now + 0.3);
  filter.frequency.exponentialRampToValueAtTime(900, now + duration);
  filter.Q.setValueAtTime(0.55, now);
  volume.gain.setValueAtTime(0.0001, now);
  volume.gain.linearRampToValueAtTime(0.045, now + 0.12);
  volume.gain.setValueAtTime(0.027, now + 0.34);
  volume.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  source.connect(filter);
  filter.connect(volume);
  volume.connect(audioContext.destination);
  source.addEventListener("ended", () => audioContext.close(), { once: true });
  source.start(now);
  source.stop(now + duration);
}

function isSlowNetwork() {
  const connection = navigator.connection;
  if (!navigator.onLine || !connection) return false;
  return connection.effectiveType === "slow-2g"
    || connection.effectiveType === "2g"
    || connection.rtt >= 1000
    || (connection.downlink > 0 && connection.downlink < 0.5);
}

openBookButton.addEventListener("click", () => {
  if (bookIntro.classList.contains("is-opening")) return;
  playBookOpeningSound();
  if (reducedMotion) {
    bookIntro.hidden = true;
    archiveContent.inert = false;
    document.body.classList.remove("book-intro-active");
    archiveHeading.focus({ preventScroll: true });
    return;
  }
  document.body.classList.add("book-opening");
  if (isSlowNetwork()) archiveContent.classList.add("is-skeleton-loading");
  bookIntro.classList.add("is-opening");
});

bookIntro.addEventListener("keydown", (event) => {
  if (event.key === "Tab") {
    event.preventDefault();
    openBookButton.focus();
  }
});

bookIntro.addEventListener("pointermove", (event) => {
  if (reducedMotion || bookIntro.classList.contains("is-opening") || event.pointerType !== "mouse") return;
  const bounds = photoBook.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width - 0.5;
  const y = (event.clientY - bounds.top) / bounds.height - 0.5;
  photoBook.style.setProperty("--book-tilt-x", `${-y * 5}deg`);
  photoBook.style.setProperty("--book-tilt-y", `${x * 7}deg`);
});

bookIntro.addEventListener("pointerleave", () => {
  photoBook.style.setProperty("--book-tilt-x", "0deg");
  photoBook.style.setProperty("--book-tilt-y", "0deg");
});

bookIntro.addEventListener("animationend", (event) => {
  if (event.target === bookIntro && event.animationName === "book-intro-open" && bookIntro.classList.contains("is-opening")) {
    bookIntro.hidden = true;
    document.body.classList.remove("book-intro-active", "book-opening");
    archiveContent.classList.remove("is-skeleton-loading");
    archiveContent.inert = false;
    archiveHeading.focus({ preventScroll: true });
  }
});

if (reducedMotion) {
  revealItems.forEach((item) => item.classList.add("is-visible"));
} else {
  document.documentElement.classList.add("motion-ready");

  if ("IntersectionObserver" in window) {
    const passageObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.01 });

    revealItems.forEach((item) => passageObserver.observe(item));
  } else {
    revealItems.forEach((item) => item.classList.add("is-visible"));
  }

  const threadLength = storyThreadPath.getTotalLength();
  storyThreadPath.style.strokeDasharray = String(threadLength);

  const updateThread = () => {
    const bounds = storyText.getBoundingClientRect();
    const progress = Math.min(1, Math.max(0, (window.innerHeight - bounds.top) / bounds.height));
    storyThreadPath.style.strokeDashoffset = String(threadLength * (1 - progress));
  };

  let threadUpdateScheduled = false;
  const scheduleThreadUpdate = () => {
    if (!threadUpdateScheduled) {
      threadUpdateScheduled = true;
      window.requestAnimationFrame(() => {
        updateThread();
        threadUpdateScheduled = false;
      });
    }
  };

  updateThread();
  window.addEventListener("scroll", scheduleThreadUpdate, { passive: true });
  window.addEventListener("resize", scheduleThreadUpdate);
  window.addEventListener("load", scheduleThreadUpdate, { once: true });
  if ("ResizeObserver" in window) {
    const threadResizeObserver = new ResizeObserver(scheduleThreadUpdate);
    threadResizeObserver.observe(storyText);
  }

  const threadBeads = [...storyText.querySelectorAll(".story-thread-bead")];
  const timelineDots = [...storyText.querySelectorAll(".story-date")];
  const previousCollisions = new Set();

  const checkThreadCollisions = () => {
    const currentCollisions = new Set();

    threadBeads.forEach((bead, beadIndex) => {
      const beadBounds = bead.getBoundingClientRect();
      const beadX = beadBounds.left + beadBounds.width / 2;
      const beadY = beadBounds.top + beadBounds.height / 2;

      timelineDots.forEach((dot, dotIndex) => {
        const dotBounds = dot.getBoundingClientRect();
        const dotStyle = window.getComputedStyle(dot, "::before");
        const dotSize = parseFloat(dotStyle.width);
        const dotX = dotBounds.left + parseFloat(dotStyle.left) + dotSize / 2;
        const dotY = dotBounds.top + parseFloat(dotStyle.top) + dotSize / 2;
        const collisionKey = `${beadIndex}:${dotIndex}`;
        const collisionDistance = (dotSize + beadBounds.width) / 2 + 2;

        if (Math.hypot(beadX - dotX, beadY - dotY) <= collisionDistance) {
          currentCollisions.add(collisionKey);
          if (!previousCollisions.has(collisionKey)) {
            dot.classList.remove("thread-impact");
            void dot.offsetWidth;
            dot.classList.add("thread-impact");
            window.setTimeout(() => dot.classList.remove("thread-impact"), 900);
          }
        }
      });
    });

    previousCollisions.clear();
    currentCollisions.forEach((collision) => previousCollisions.add(collision));
    window.requestAnimationFrame(checkThreadCollisions);
  };

  window.requestAnimationFrame(checkThreadCollisions);
}

const daysTogether = document.querySelector("[data-duration='days']");
const relationshipStart = new Date(2026, 9, 15).getTime();

function updateTogetherCounter() {
  const elapsedSeconds = Math.max(0, Math.floor((Date.now() - relationshipStart) / 1000));
  daysTogether.textContent = String(Math.floor(elapsedSeconds / 86_400));
}

updateTogetherCounter();
setInterval(updateTogetherCounter, 60_000);

const birthdayCountdown = document.querySelector("#birthday-countdown");

function updateBirthdayCountdown() {
  const now = new Date();
  if (now.getMonth() === 5 && now.getDate() === 29) {
    birthdayCountdown.textContent = "today ♡";
    return;
  }

  const nextBirthday = new Date(now.getFullYear(), 5, 29);
  if (nextBirthday <= now) nextBirthday.setFullYear(nextBirthday.getFullYear() + 1);
  const remainingSeconds = Math.floor((nextBirthday.getTime() - now.getTime()) / 1000);
  const days = Math.floor(remainingSeconds / 86_400);
  const hours = Math.floor((remainingSeconds % 86_400) / 3_600);
  const minutes = Math.floor((remainingSeconds % 3_600) / 60);
  const seconds = remainingSeconds % 60;
  const formatTimePart = (value) => String(value).padStart(2, "0");

  birthdayCountdown.textContent = `${days} ${days === 1 ? "day" : "days"} · ${formatTimePart(hours)}:${formatTimePart(minutes)}:${formatTimePart(seconds)}`;
}

updateBirthdayCountdown();
setInterval(updateBirthdayCountdown, 1000);

photoCards.forEach((button) => {
  ["contextmenu", "dragstart"].forEach((eventName) => {
    button.addEventListener(eventName, (event) => event.preventDefault());
  });

  button.addEventListener("click", () => {
    const isFlipped = button.classList.toggle("is-flipped");
    button.setAttribute("aria-pressed", String(isFlipped));
    button.setAttribute("aria-label", isFlipped ? button.dataset.frontLabel : button.dataset.backLabel);
  });
});

const lilyOpen = document.querySelector("#lily-open");
const lilyStage = document.querySelector("#lily-stage");
const lilyCanvas = document.querySelector("#lily-canvas");
const lilyFallback = document.querySelector("#lily-webgl-fallback");
const lilyClose = document.querySelector("#lily-close");
const lilyPause = document.querySelector("#lily-pause");
let lilyScene;

function updateLilyPauseControl(paused) {
  lilyPause.textContent = paused ? "Play" : "Pause";
  lilyPause.setAttribute("aria-label", `${paused ? "Play" : "Pause"} lily animation`);
}

lilyOpen.addEventListener("click", () => {
  lilyStage.hidden = false;
  lilyOpen.setAttribute("aria-expanded", "true");
  if (!lilyScene) lilyScene = window.createLilyScene(lilyCanvas, lilyFallback, updateLilyPauseControl);
  else lilyScene.setActive(true);
});

lilyClose.addEventListener("click", () => {
  lilyStage.hidden = true;
  lilyOpen.setAttribute("aria-expanded", "false");
  lilyScene?.setActive(false);
  lilyOpen.focus();
});
lilyPause.addEventListener("click", () => lilyScene?.togglePause());

const letterToggle = document.querySelector(".letter-toggle");
const loveNote = document.querySelector("#love-note");
const letterButtonCopy = letterToggle.querySelector(".letter-button-copy");

letterToggle.addEventListener("click", () => {
  if (loveNote.open) {
    closeLetter();
  } else {
    loveNote.showModal();
    letterToggle.setAttribute("aria-expanded", "true");
    letterToggle.setAttribute("aria-label", letterToggle.dataset.openLabel);
    letterButtonCopy.textContent = "close the letter";
  }
});

const letterClose = loveNote.querySelector(".letter-close");

function resetLetterButton() {
  letterToggle.setAttribute("aria-expanded", "false");
  letterToggle.setAttribute("aria-label", letterToggle.dataset.closedLabel);
  letterButtonCopy.textContent = "read the letter I wrote for you";
}

function closeLetter() {
  if (!loveNote.open || loveNote.classList.contains("is-closing")) return;
  loveNote.classList.add("is-closing");
}

letterClose.addEventListener("click", closeLetter);
loveNote.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    event.preventDefault();
    closeLetter();
  }
});
loveNote.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeLetter();
});
loveNote.addEventListener("click", (event) => {
  if (event.target === loveNote) closeLetter();
});
loveNote.addEventListener("animationend", (event) => {
  if (event.target === loveNote && event.animationName === "letter-modal-out") loveNote.close();
});
loveNote.addEventListener("close", () => {
  loveNote.classList.remove("is-closing");
  resetLetterButton();
});

const musicPlayerPanel = document.querySelector("#music-player-panel");
const playerVisibilityToggle = document.querySelector("#player-visibility-toggle");
const playerVisibilityCopy = playerVisibilityToggle.querySelector(".player-visibility-copy");
musicPlayerPanel.inert = true;

const positionPlayerVisibilityToggle = () => {
  playerVisibilityToggle.style.setProperty("--player-panel-height", `${musicPlayerPanel.offsetHeight}px`);
};

positionPlayerVisibilityToggle();
if ("ResizeObserver" in window) {
  const playerPanelResizeObserver = new ResizeObserver(positionPlayerVisibilityToggle);
  playerPanelResizeObserver.observe(musicPlayerPanel);
}
window.addEventListener("resize", positionPlayerVisibilityToggle);

playerVisibilityToggle.addEventListener("click", () => {
  const isVisible = playerVisibilityToggle.getAttribute("aria-expanded") !== "true";
  if (isVisible) {
    musicPlayerPanel.classList.remove("is-hidden");
    musicPlayerPanel.classList.add("is-revealing");
  } else {
    musicPlayerPanel.classList.remove("is-revealing");
    musicPlayerPanel.classList.add("is-hidden");
  }
  musicPlayerPanel.inert = !isVisible;
  playerVisibilityToggle.classList.toggle("is-player-hidden", !isVisible);
  playerVisibilityToggle.setAttribute("aria-expanded", String(isVisible));
  playerVisibilityToggle.setAttribute("aria-label", `${isVisible ? "Hide" : "Show"} CD player`);
  playerVisibilityCopy.textContent = isVisible ? "Hide player" : "Show player";
});
musicPlayerPanel.addEventListener("animationend", (event) => {
  if (event.target.matches(".spotify-player") && event.animationName === "player-found") {
    musicPlayerPanel.classList.remove("is-revealing");
  }
});

const spotifyPlayer = document.querySelector("#spotify-player");
const cdDisc = document.querySelector(".cd-disc");
const ejectButton = document.querySelector("#cd-eject");
const audioPlayer = document.querySelector("#audio-player");
const playerStatus = document.querySelector("#player-status");
const trackTitle = document.querySelector("#track-title");
const trackArtist = document.querySelector("#track-artist");
const trackCount = document.querySelector("#track-count");
const playToggle = document.querySelector("#play-toggle");
const playIcon = document.querySelector("#play-icon");
const shuffleButton = document.querySelector("#shuffle-button");
const previousButton = document.querySelector("#previous-button");
const nextButton = document.querySelector("#next-button");
const repeatButton = document.querySelector("#repeat-button");
const seekSlider = document.querySelector("#seek-slider");
const elapsedTime = document.querySelector("#elapsed-time");
const totalTime = document.querySelector("#total-time");
const volumeSlider = document.querySelector("#volume-slider");
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

const tracks = [
  { title: "We Fell in Love in October", artist: "girl in red", src: "assets/audio/girl in red - we fell in love in october.mp3" },
  { title: "Paraluman", artist: "Adie", src: "assets/audio/Paraluman - Adie (Lyrics).mp3" },
  { title: "No. 1 Party Anthem", artist: "Arctic Monkeys", src: "assets/audio/Arctic Monkeys - No. 1 Party Anthem (Lyrics).mp3" },
  { title: "My Love Mine All Mine", artist: "Mitski", src: "assets/audio/My Love Mine All Mine.mp3" },
  { title: "love.", artist: "wave to earth", src: "assets/audio/wave to earth - love. (Official Lyric Video).mp3" },
  { title: "Old Love", artist: "Yuji Putri Dahlia", src: "assets/audio/Old Love - Yuji Putri Dahlia (Official Lyrics Video).mp3" },
  { title: "Pwede Ka Ba", artist: "Frank Ely", src: "assets/audio/FRANK ELY - Pwede Ka Ba (Lyric Video).mp3" },
];

let currentTrackIndex = 0;
let loadedTrackIndex = -1;
let isDiscInserted = false;
let shuffleEnabled = false;
let repeatCurrentTrack = true;
let audioContext;
let audioAnalyser;
let audioFrequencyData;
let audioGlowFrame = 0;
let previousBassLevel = 0;
let averageBassLevel = 0;
let beatPulse = 0;
let lastBeatTime = 0;
let previousFrameTime = 0;

audioPlayer.loop = repeatCurrentTrack;
audioPlayer.volume = Number(volumeSlider.value);

function initializeAudioAnalysis() {
  if (audioAnalyser) return true;
  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextConstructor) {
    console.warn("Web Audio is unavailable; the player glow cannot follow the music.");
    return false;
  }

  const context = new AudioContextConstructor();
  const analyser = context.createAnalyser();
  analyser.fftSize = 1024;
  analyser.smoothingTimeConstant = .28;
  const source = context.createMediaElementSource(audioPlayer);
  source.connect(analyser);
  analyser.connect(context.destination);

  audioContext = context;
  audioAnalyser = analyser;
  audioFrequencyData = new Uint8Array(analyser.frequencyBinCount);
  return true;
}

function updateAudioGlow(timestamp) {
  if (audioPlayer.paused || !audioAnalyser || !audioContext || reducedMotionQuery.matches) {
    audioGlowFrame = 0;
    return;
  }

  audioAnalyser.getByteFrequencyData(audioFrequencyData);
  const binWidth = audioContext.sampleRate / audioAnalyser.fftSize;
  const firstBassBin = Math.max(1, Math.floor(55 / binWidth));
  const lastBassBin = Math.min(audioFrequencyData.length - 1, Math.ceil(180 / binWidth));
  let bassTotal = 0;
  for (let bin = firstBassBin; bin <= lastBassBin; bin += 1) {
    bassTotal += audioFrequencyData[bin];
  }
  const bassLevel = bassTotal / (lastBassBin - firstBassBin + 1) / 255;
  const elapsed = previousFrameTime ? Math.min(timestamp - previousFrameTime, 50) : 16;
  const beatThreshold = Math.max(.18, averageBassLevel * 1.3);

  if (bassLevel > beatThreshold && bassLevel > previousBassLevel + .025 && timestamp - lastBeatTime > 180) {
    beatPulse = Math.min(1, Math.max(beatPulse, .35 + bassLevel * 1.2));
    lastBeatTime = timestamp;
  } else {
    beatPulse *= Math.exp(-elapsed / 220);
  }

  averageBassLevel += (bassLevel - averageBassLevel) * .025;
  previousBassLevel = bassLevel;
  previousFrameTime = timestamp;
  spotifyPlayer.style.setProperty("--beat-blur", `${(5 + beatPulse * 20).toFixed(1)}px`);
  spotifyPlayer.style.setProperty("--beat-spread", `${(1 + beatPulse * 4).toFixed(1)}px`);
  spotifyPlayer.style.setProperty("--beat-alpha", `${(.14 + beatPulse * .5).toFixed(3)}`);
  audioGlowFrame = window.requestAnimationFrame(updateAudioGlow);
}

function startAudioGlow() {
  if (!audioAnalyser || audioGlowFrame || reducedMotionQuery.matches) return;
  previousBassLevel = 0;
  averageBassLevel = 0;
  beatPulse = 0;
  lastBeatTime = 0;
  previousFrameTime = 0;
  audioGlowFrame = window.requestAnimationFrame(updateAudioGlow);
}

function stopAudioGlow() {
  if (!audioGlowFrame) return;
  window.cancelAnimationFrame(audioGlowFrame);
  audioGlowFrame = 0;
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return "0:00";
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${remainingSeconds}`;
}

function updateTrackDetails() {
  const track = tracks[currentTrackIndex];
  trackTitle.textContent = track.title;
  trackArtist.textContent = track.artist;
  trackCount.textContent = `${String(currentTrackIndex + 1).padStart(2, "0")} / ${String(tracks.length).padStart(2, "0")}`;
  cdDisc.setAttribute("aria-label", isDiscInserted
    ? `${audioPlayer.paused ? "Play" : "Pause"} ${track.title}`
    : `Insert the CD and play ${track.title}`);
}

function updatePlaybackControls() {
  const isPlaying = !audioPlayer.paused;
  const wasPlaying = spotifyPlayer.classList.contains("is-playing");
  const wasSpinningDown = spotifyPlayer.classList.contains("is-spinning-down");
  playIcon.textContent = isPlaying ? "Ⅱ" : "▶";
  playToggle.setAttribute("aria-label", isPlaying ? "Pause song" : "Play song");
  playToggle.setAttribute("aria-pressed", String(isPlaying));
  cdDisc.setAttribute("aria-pressed", String(isDiscInserted));
  cdDisc.setAttribute("aria-label", isDiscInserted
    ? `${isPlaying ? "Pause" : "Play"} ${tracks[currentTrackIndex].title}`
    : `Insert the CD and play ${tracks[currentTrackIndex].title}`);
  if (isPlaying) {
    startAudioGlow();
    if (wasSpinningDown) spotifyPlayer.style.setProperty("--disc-angle", getComputedStyle(cdDisc).rotate);
    spotifyPlayer.classList.remove("is-spinning-down");
    spotifyPlayer.classList.add("is-playing");
  } else if (wasPlaying) {
    stopAudioGlow();
    spotifyPlayer.style.setProperty("--disc-angle", getComputedStyle(cdDisc).rotate);
    spotifyPlayer.classList.remove("is-playing");
    spotifyPlayer.classList.add("is-spinning-down");
  }
}

function updateProgress() {
  const duration = audioPlayer.duration;
  if (Number.isFinite(duration) && duration > 0) {
    seekSlider.max = String(duration);
    seekSlider.value = String(audioPlayer.currentTime);
    seekSlider.disabled = false;
    totalTime.textContent = formatTime(duration);
    const progress = (audioPlayer.currentTime / duration) * 100;
    seekSlider.style.setProperty("--seek-progress", `${progress}%`);
  } else {
    seekSlider.value = "0";
    seekSlider.disabled = true;
    totalTime.textContent = "0:00";
    seekSlider.style.setProperty("--seek-progress", "0%");
  }
  elapsedTime.textContent = formatTime(audioPlayer.currentTime);
}

function loadCurrentTrack() {
  audioPlayer.src = tracks[currentTrackIndex].src;
  audioPlayer.loop = repeatCurrentTrack;
  loadedTrackIndex = currentTrackIndex;
  audioPlayer.load();
  updateProgress();
}

async function playCurrentTrack() {
  if (!isDiscInserted) {
    isDiscInserted = true;
    spotifyPlayer.classList.add("is-loaded");
    ejectButton.disabled = false;
  }
  if (loadedTrackIndex !== currentTrackIndex) loadCurrentTrack();

  try {
    if (initializeAudioAnalysis() && audioContext.state !== "running") await audioContext.resume();
  } catch (error) {
    console.error("Audio-reactive player glow could not be initialized.", error);
  }

  try {
    await audioPlayer.play();
  } catch (error) {
    spotifyPlayer.classList.remove("is-playing");
    updatePlaybackControls();
    playerStatus.textContent = "Couldn't play this MP3. Check that the file is available and supported.";
    console.error("Audio playback failed.", error);
  }
}

function changeTrack(direction, shouldPlay = !audioPlayer.paused && isDiscInserted) {
  if (shuffleEnabled && tracks.length > 1) {
    let shuffledIndex = currentTrackIndex;
    while (shuffledIndex === currentTrackIndex) {
      shuffledIndex = Math.floor(Math.random() * tracks.length);
    }
    currentTrackIndex = shuffledIndex;
  } else {
    currentTrackIndex = (currentTrackIndex + direction + tracks.length) % tracks.length;
  }

  updateTrackDetails();
  updateProgress();
  if (isDiscInserted) {
    audioPlayer.pause();
    loadCurrentTrack();
    if (shouldPlay) playCurrentTrack();
  }
}

cdDisc.addEventListener("click", () => {
  if (!isDiscInserted || audioPlayer.paused) {
    playCurrentTrack();
  } else {
    audioPlayer.pause();
  }
});

playToggle.addEventListener("click", () => {
  if (audioPlayer.paused) {
    playCurrentTrack();
  } else {
    audioPlayer.pause();
  }
});

ejectButton.addEventListener("click", () => {
  isDiscInserted = false;
  audioPlayer.pause();
  audioPlayer.removeAttribute("src");
  audioPlayer.load();
  loadedTrackIndex = -1;
  spotifyPlayer.classList.remove("is-loaded");
  ejectButton.disabled = true;
  updateProgress();
  updateTrackDetails();
  updatePlaybackControls();
  playerStatus.textContent = "CD ejected. Insert it again whenever you want to listen.";
  cdDisc.focus();
});

shuffleButton.addEventListener("click", () => {
  shuffleEnabled = !shuffleEnabled;
  shuffleButton.setAttribute("aria-pressed", String(shuffleEnabled));
  shuffleButton.setAttribute("aria-label", `Shuffle ${shuffleEnabled ? "on" : "off"}`);
  playerStatus.textContent = `Shuffle ${shuffleEnabled ? "on" : "off"}. Repeat-one ${repeatCurrentTrack ? "on" : "off"}.`;
});

previousButton.addEventListener("click", () => changeTrack(-1));
nextButton.addEventListener("click", () => changeTrack(1));

repeatButton.addEventListener("click", () => {
  repeatCurrentTrack = !repeatCurrentTrack;
  audioPlayer.loop = repeatCurrentTrack;
  repeatButton.setAttribute("aria-pressed", String(repeatCurrentTrack));
  repeatButton.setAttribute("aria-label", `Repeat current song ${repeatCurrentTrack ? "on" : "off"}`);
  repeatButton.classList.toggle("is-active", repeatCurrentTrack);
  repeatButton.querySelector("sup").hidden = !repeatCurrentTrack;
  playerStatus.textContent = repeatCurrentTrack
    ? "Repeat-one is on."
    : "Repeat-one is off. The playlist will continue to the next song.";
});

seekSlider.addEventListener("input", () => {
  if (Number.isFinite(audioPlayer.duration)) {
    audioPlayer.currentTime = Number(seekSlider.value);
    updateProgress();
  }
});

volumeSlider.addEventListener("input", () => {
  audioPlayer.volume = Number(volumeSlider.value);
});

audioPlayer.addEventListener("play", () => {
  updatePlaybackControls();
  playerStatus.textContent = `${tracks[currentTrackIndex].title} is playing${repeatCurrentTrack ? " on repeat" : ""}.`;
});

cdDisc.addEventListener("animationend", (event) => {
  if (event.animationName !== "disc-spin-down") return;
  spotifyPlayer.style.setProperty("--disc-angle", getComputedStyle(cdDisc).rotate);
  spotifyPlayer.classList.remove("is-spinning-down");
});

audioPlayer.addEventListener("pause", () => {
  updatePlaybackControls();
  if (isDiscInserted) playerStatus.textContent = `${tracks[currentTrackIndex].title} is paused.`;
});

audioPlayer.addEventListener("timeupdate", updateProgress);
audioPlayer.addEventListener("loadedmetadata", updateProgress);
audioPlayer.addEventListener("ended", () => {
  if (!repeatCurrentTrack) changeTrack(1, true);
});
audioPlayer.addEventListener("error", () => {
  if (isDiscInserted) {
    playerStatus.textContent = `Couldn't load ${tracks[currentTrackIndex].title}. Check that the MP3 file is available.`;
  }
});

updateTrackDetails();
updatePlaybackControls();
updateProgress();
