// notes.js — Notepad module

export function createNotepadElement(id, content) {
  const notepad = document.createElement("div");
  notepad.className = "card-common notepad-card";
  notepad.id = `notepad-${id}`;

  const title = document.createElement("div");
  title.className = "card-title";
  title.textContent = `Notepad ${id}`;
  notepad.appendChild(title);

  const list = document.createElement("div");
  list.className = "memo-list";

  for (let i = 0; i < 6; i++) {
    const line = document.createElement("div");
    line.className = "memo-item";
    line.contentEditable = true;
    line.dataset.placeholder = "Type here...";
    list.appendChild(line);
  }

  notepad.appendChild(list);
  return notepad;
}

function resizeMemoFont(memo) {
  const minFontSize = 11;
  const maxFontSize = 13;
  let currentFontSize = maxFontSize;
  memo.style.fontSize = `${currentFontSize}px`;
  memo.style.whiteSpace = "nowrap";
  while (memo.scrollWidth > memo.clientWidth && currentFontSize > minFontSize) {
    currentFontSize -= 0.5;
    memo.style.fontSize = `${currentFontSize}px`;
  }
  if (memo.scrollWidth > memo.clientWidth) {
    memo.style.whiteSpace = "normal";
    memo.style.wordBreak = "break-word";
  } else {
    memo.style.whiteSpace = "nowrap";
  }
}

export function setupNotepads(notes) {
  const memos = document.querySelectorAll(".memo-item");
  notes = notes || [];

  memos.forEach((memo, index) => {
    if (notes[index]) {
      memo.textContent = notes[index];
      resizeMemoFont(memo);
    }
  });

  let timeout;
  let saveInProgress = false;
  let savePending = false;

  const flushSave = () => {
    saveInProgress = true;
    const allNotes = Array.from(memos).map((m) => m.textContent);
    fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notes: allNotes }),
    }).catch((e) => console.error("Save failed", e))
      .finally(() => {
        saveInProgress = false;
        if (savePending) {
          savePending = false;
          flushSave();
        }
      });
  };

  const saveNotes = () => {
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      if (saveInProgress) {
        savePending = true;
        return;
      }
      flushSave();
    }, 800);
  };

  memos.forEach((memo) => {
    memo.addEventListener("input", () => {
      resizeMemoFont(memo);
      saveNotes();
    });
    memo.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
      }
    });
  });
}

export function setupGlassBox(container, name) {
  container.style.background = "rgba(255, 255, 255, 0.1)";
  container.style.backdropFilter = "blur(4px)";
  container.innerHTML = `<span style="font-weight: 600; font-size: 1.2rem; opacity: 0.8; color: white;">${name.charAt(0)}</span>`;
}
