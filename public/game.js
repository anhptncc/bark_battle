class GameRenderer {
  constructor() {
    this.p1Dog = document.getElementById('p1-dog');
    this.p2Dog = document.getElementById('p2-dog');
    this.p1BarkText = document.getElementById('p1-bark-text');
    this.p2BarkText = document.getElementById('p2-bark-text');
    this.powerBar = document.getElementById('power-bar');
    this.p1VolumeLabel = document.getElementById('p1-volume-label');
    this.p2VolumeLabel = document.getElementById('p2-volume-label');
    this.p1Name = document.getElementById('p1-name');
    this.p2Name = document.getElementById('p2-name');
    this.barkWords = ['BARK!', 'WOOF!', 'GRRR!', 'ARF!', 'RUFF!'];
    this.lastBark1 = false;
    this.lastBark2 = false;
    this.partyEls = new Map();
  }

  setPlayerNames(name1, name2) {
    this.p1Name.textContent = name1;
    this.p2Name.textContent = name2;
  }

  update(data) {
    const { barPosition, player1Volume, player2Volume } = data;
    this.powerBar.style.width = (barPosition * 100) + '%';
    this.p1VolumeLabel.textContent = Math.round((player1Volume || 0) * 100) + '%';
    this.p2VolumeLabel.textContent = Math.round((player2Volume || 0) * 100) + '%';

    const isBarking1 = (player1Volume || 0) > 0.05;
    const isBarking2 = (player2Volume || 0) > 0.05;

    this.p1Dog.src = isBarking1 ? '/images/dog_barking.png' : '/images/dog_normal.png';
    this.p2Dog.src = isBarking2 ? '/images/dog_barking.png' : '/images/dog_normal.png';
    this.p1Dog.classList.toggle('barking', isBarking1);
    this.p2Dog.classList.toggle('barking', isBarking2);

    if (isBarking1 && !this.lastBark1) this.showBarkText(this.p1BarkText);
    if (isBarking2 && !this.lastBark2) this.showBarkText(this.p2BarkText);
    this.lastBark1 = isBarking1;
    this.lastBark2 = isBarking2;
  }

  showBarkText(element) {
    const word = this.barkWords[Math.floor(Math.random() * this.barkWords.length)];
    element.textContent = word;
    element.classList.remove('hidden');
    element.style.animation = 'none';
    void element.offsetWidth;
    element.style.animation = 'floatUp 0.8s ease-out forwards';
    setTimeout(() => element.classList.add('hidden'), 800);
  }

  /* PARTY MODE */
  partyRenderPlayers(players) {
    const container = document.getElementById('dogs-container');
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const currentIds = new Set(players.map((p) => p.id));
    for (const [id, entry] of this.partyEls) {
      if (!currentIds.has(id)) { entry.el.remove(); this.partyEls.delete(id); }
    }
    for (const p of players) {
      if (!this.partyEls.has(p.id)) {
        const div = document.createElement('div');
        div.className = 'dog-card';
        div.innerHTML = `
          <div class="dog-name">${p.name}</div>
          <div class="dog-img-container">
            <img src="/images/dog_normal.png" alt="" class="dog-img" />
            <div class="bark-text hidden"></div>
          </div>
        `;
        div.style.left = (10 + Math.random() * 60) + '%';
        div.style.top = (5 + Math.random() * 50) + '%';
        container.appendChild(div);
        this.partyEls.set(p.id, { el: div, lastBark: false });
      }
    }
  }

  partyUpdateVolume(playerId, volume) {
    const entry = this.partyEls.get(playerId);
    if (!entry) return;
    const img = entry.el.querySelector('.dog-img');
    const barkText = entry.el.querySelector('.bark-text');
    const isBarking = volume > 0.05;

    img.src = isBarking ? '/images/dog_barking.png' : '/images/dog_normal.png';
    if (isBarking && !entry.lastBark) {
      const word = this.barkWords[Math.floor(Math.random() * this.barkWords.length)];
      barkText.textContent = word;
      barkText.classList.remove('hidden');
      barkText.style.animation = 'none';
      void barkText.offsetWidth;
      barkText.style.animation = 'floatUp 0.8s ease-out forwards';
      setTimeout(() => barkText.classList.add('hidden'), 800);
    }
    entry.lastBark = isBarking;
  }
}
