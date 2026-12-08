"use strict";

// Only add excerpts cleared for display in this campaign, with their rights reference.
// Song metadata and visitor-supplied links do not confer permission to display lyrics.
const licensedLyrics = new Map();

const localLetters = (() => {
  const prefix = "hit-us-letter:v1:";
  const participantKey = "hit-us-participant:v1";
  const sessionLetters = new Map();
  let sessionParticipant;

  function participant() {
    sessionParticipant ??= crypto.randomUUID();
    try {
      const existing = localStorage.getItem(participantKey);
      if (existing) return existing;
      localStorage.setItem(participantKey, sessionParticipant);
    } catch { /* The current page can still run the demo. */ }
    return sessionParticipant;
  }

  function save(record) {
    if (!record.songId || !record.songTitle || !record.artistName || !record.personalFeedback.trim()) return false;
    if (sessionLetters.has(record.submissionId)) return true;
    const entry = { ...record, participantId: participant(), submittedAt: new Date().toISOString() };
    const key = prefix + entry.submissionId;
    try {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(entry));
    } catch { /* Keep the letter in this page when browser storage is unavailable. */ }
    sessionLetters.set(entry.submissionId, entry);
    return true;
  }

  function records() {
    const entries = new Map(sessionLetters);
    try {
      for (const key of Object.keys(localStorage)) {
        if (!key.startsWith(prefix)) continue;
        try {
          const entry = JSON.parse(localStorage.getItem(key));
          if (entry?.submissionId && entry.participantId && entry.songId && entry.personalFeedback?.trim()) {
            entries.set(entry.submissionId, entry);
          }
        } catch { /* Skip an unreadable local entry. */ }
      }
    } catch { /* Session-only mode. */ }
    return Array.from(entries.values());
  }

  function musicAnalytics() {
    const latest = new Map();
    for (const entry of records()) {
      const previous = latest.get(entry.participantId);
      if (!previous || previous.submittedAt <= entry.submittedAt) latest.set(entry.participantId, entry);
    }
    const songs = new Map(), artists = new Map();
    for (const entry of latest.values()) {
      const artist = entry.artistName.normalize("NFKC").trim().toLowerCase();
      songs.set(entry.songId, (songs.get(entry.songId) || 0) + 1);
      artists.set(artist, (artists.get(artist) || 0) + 1);
    }
    return { participants: latest.size, songs, artists };
  }

  function reputationAnalytics() {
    return records().map(({ submissionId, personalFeedback }) => ({ submissionId, personalFeedback }));
  }
  return { save, musicAnalytics, reputationAnalytics };
})();
