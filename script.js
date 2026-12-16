if ("scrollRestoration" in history) history.scrollRestoration = "manual";

const rootElement = document.documentElement;
const inlineScrollBehavior = rootElement.style.scrollBehavior;
rootElement.style.scrollBehavior = "auto";
window.scrollTo(0, 0);
rootElement.style.scrollBehavior = inlineScrollBehavior;

const photoCards = document.querySelectorAll(".photo-card");
const revealItems = document.querySelectorAll(".story-passage");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const introHero = document.querySelector("#intro-hero");
const skipIntroButton = document.querySelector("#skip-intro");
const archiveContent = document.querySelector("#archive-content");
const archiveHeading = document.querySelector(".story-opening h1");
const archiveOpening = document.querySelector(".story-opening");
let storyMotionInitialized = false;

function initializeStoryMotion() {
  if (storyMotionInitialized || reducedMotion) return;
  storyMotionInitialized = true;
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

  const updateScrollDepth = () => {
    const viewportHeight = window.innerHeight;

    revealItems.forEach((passage) => {
      if (!passage.classList.contains("is-visible")) return;

      passage.querySelectorAll(".story-photo").forEach((photo) => {
        const photoBounds = photo.getBoundingClientRect();
        const photoOffset = (photoBounds.top + photoBounds.height / 2 - viewportHeight / 2) / viewportHeight;
        photo.style.setProperty("--photo-scroll-y", `${Math.min(24, Math.max(-24, photoOffset * -36))}px`);
      });
    });
  };

  let scrollDepthScheduled = false;
  const scheduleScrollDepth = () => {
    if (scrollDepthScheduled) return;
    scrollDepthScheduled = true;
    window.requestAnimationFrame(() => {
      updateScrollDepth();
      scrollDepthScheduled = false;
    });
  };

  updateScrollDepth();
  window.addEventListener("scroll", scheduleScrollDepth, { passive: true });
  window.addEventListener("resize", scheduleScrollDepth);
}

function revealArchive() {
  if (introHero.hidden) return;
  introHero.hidden = true;
  document.body.classList.remove("intro-hero-active");
  archiveContent.classList.remove("is-skeleton-loading");
  archiveContent.inert = false;
  archiveOpening.classList.add("is-entering");
  initializeStoryMotion();
  archiveHeading.focus({ preventScroll: true });
}

skipIntroButton.addEventListener("click", revealArchive);

function isSlowNetwork() {
  const connection = navigator.connection;
  if (!navigator.onLine || !connection) return false;
  return connection.effectiveType === "slow-2g"
    || connection.effectiveType === "2g"
    || connection.rtt >= 1000
    || (connection.downlink > 0 && connection.downlink < 0.5);
}

introHero.addEventListener("animationend", (event) => {
  if (event.target === introHero && event.animationName === "intro-hero-dismiss" && introHero.classList.contains("is-opening")) {
    revealArchive();
  }
});

if (reducedMotion) {
  introHero.hidden = true;
  archiveContent.inert = false;
  document.body.classList.remove("intro-hero-active");
  archiveHeading.focus({ preventScroll: true });
} else {
  if (isSlowNetwork()) archiveContent.classList.add("is-skeleton-loading");
  introHero.classList.add("is-opening");
}

if (reducedMotion) {
  revealItems.forEach((item) => item.classList.add("is-visible"));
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
  button.addEventListener("click", () => {
    const isFlipped = button.classList.toggle("is-flipped");
    button.setAttribute("aria-pressed", String(isFlipped));
    button.setAttribute("aria-label", isFlipped ? button.dataset.frontLabel : button.dataset.backLabel);
  });
});

const storyPhotos = document.querySelectorAll(".story-photo");
if (!reducedMotion && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
  storyPhotos.forEach((photo) => {
    let pointerFrame = 0;
    let rotateX = 0;
    let rotateY = 0;
    photo.addEventListener("pointerenter", () => photo.classList.add("is-pointer-hovered"));
    photo.addEventListener("pointermove", (event) => {
      const bounds = photo.getBoundingClientRect();
      const pointerX = (event.clientX - bounds.left) / bounds.width;
      const pointerY = (event.clientY - bounds.top) / bounds.height;
      rotateX = (.5 - pointerY) * 9;
      rotateY = (pointerX - .5) * 11;
      if (pointerFrame) return;
      pointerFrame = window.requestAnimationFrame(() => {
        photo.style.setProperty("--photo-rotate-x", `${rotateX}deg`);
        photo.style.setProperty("--photo-rotate-y", `${rotateY}deg`);
        pointerFrame = 0;
      });
    });
    photo.addEventListener("pointerleave", () => {
      if (pointerFrame) window.cancelAnimationFrame(pointerFrame);
      pointerFrame = 0;
      photo.classList.remove("is-pointer-hovered");
      photo.style.removeProperty("--photo-rotate-x");
      photo.style.removeProperty("--photo-rotate-y");
    });
  });
}

const lettersToggle = document.querySelector("#letters-toggle");
const letterDialog = document.querySelector("#letter-dialog");
const letterClose = document.querySelector("#letter-close");
const letterEntries = [...letterDialog.querySelectorAll(".letter-entry")];
const letterPosition = document.querySelector("#letter-position");
const previousLetterButton = document.querySelector("#previous-letter");
const nextLetterButton = document.querySelector("#next-letter");
let activeLetterIndex = 0;

const updateLetterNavigation = () => {
  letterEntries.forEach((entry, index) => {
    entry.hidden = index !== activeLetterIndex;
  });
  previousLetterButton.disabled = activeLetterIndex === 0;
  nextLetterButton.disabled = activeLetterIndex === letterEntries.length - 1;
  letterPosition.textContent = `${activeLetterIndex + 1} / ${letterEntries.length}`;
  letterDialog.setAttribute("aria-labelledby", letterEntries[activeLetterIndex].querySelector(".letter-greeting").id);
  letterDialog.scrollTop = 0;
};

lettersToggle.addEventListener("click", () => {
  if (letterDialog.open) {
    letterDialog.close();
  } else {
    letterDialog.showModal();
    letterDialog.scrollTop = 0;
    lettersToggle.setAttribute("aria-expanded", "true");
  }
});
previousLetterButton.addEventListener("click", () => {
  if (activeLetterIndex === 0) return;
  activeLetterIndex -= 1;
  updateLetterNavigation();
});
nextLetterButton.addEventListener("click", () => {
  if (activeLetterIndex === letterEntries.length - 1) return;
  activeLetterIndex += 1;
  updateLetterNavigation();
});
letterClose.addEventListener("click", () => letterDialog.close());
letterDialog.addEventListener("close", () => lettersToggle.setAttribute("aria-expanded", "false"));

const musicPlayerPanel = document.querySelector("#music-player-panel");
const bottomActions = document.querySelector("#bottom-actions");
const playerVisibilityToggle = document.querySelector("#player-visibility-toggle");
const playerVisibilityCopy = playerVisibilityToggle.querySelector(".player-visibility-copy");
musicPlayerPanel.inert = true;

const positionPlayerVisibilityToggle = () => {
  bottomActions.style.setProperty("--player-panel-height", `${musicPlayerPanel.offsetHeight}px`);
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
  bottomActions.classList.toggle("is-player-hidden", !isVisible);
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
  { title: "K.", artist: "Cigarettes After Sex", src: "assets/audio/K. - Cigarettes After Sex.mp3" },
  { title: "Pinipili", artist: "MATÉO", src: "assets/audio/MATE\u0301O - Pinipili (Official Lyric Video).mp3" },
  { title: "blue", artist: "yung kai", src: "assets/audio/yung kai - blue (official music video).mp3" },
  { title: "18", artist: "One Direction", src: "assets/audio/One Direction - 18 (Audio).mp3" },
  { title: "I Thought I Saw Your Face Today", artist: "She & Him", src: "assets/audio/She & Him - I Thought I Saw Your Face Today (Official Lyric Video).mp3" },
  { title: "Passenger Seat", artist: "Stephen Speaks", src: "assets/audio/Passenger Seat - Stephen Speaks (Lyrics) _.mp3" },
  { title: "Heaven", artist: "Bryan Adams", src: "assets/audio/Bryan Adams - Heaven (Official Music Video).mp3" },
  { title: "Can't Help Falling in Love", artist: "Elvis Presley with The Royal Philharmonic Orchestra", src: "assets/audio/Cant Help Falling In Love (with The Royal Philharmonic Orchestra).mp3" },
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
  const isCurrentTrackPlaying = loadedTrackIndex === currentTrackIndex && !audioPlayer.paused;
  trackTitle.textContent = track.title;
  trackArtist.textContent = track.artist;
  trackCount.textContent = `${String(currentTrackIndex + 1).padStart(2, "0")} / ${String(tracks.length).padStart(2, "0")}`;
  cdDisc.setAttribute("aria-label", isDiscInserted
    ? `${isCurrentTrackPlaying ? "Pause" : "Play"} ${track.title}`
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
  updateTrackDetails();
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
