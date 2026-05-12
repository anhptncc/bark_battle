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
    this.barkCooldown1 = 0;
    this.barkCooldown2 = 0;
  }

  setPlayerNames(name1, name2) {
    this.p1Name.textContent = name1;
    this.p2Name.textContent = name2;
  }

  update(data) {
    const { barPosition, player1Volume, player2Volume } = data;

    const barPercent = barPosition * 100;
    this.powerBar.style.width = barPercent + '%';

    this.p1VolumeLabel.textContent = Math.round((player1Volume || 0) * 100) + '%';
    this.p2VolumeLabel.textContent = Math.round((player2Volume || 0) * 100) + '%';

    const isBarking1 = (player1Volume || 0) > 0.05;
    const isBarking2 = (player2Volume || 0) > 0.05;

    this.p1Dog.src = isBarking1 ? '/images/dog_barking.png' : '/images/dog_normal.png';
    this.p2Dog.src = isBarking2 ? '/images/dog_barking.png' : '/images/dog_normal.png';

    this.p1Dog.classList.toggle('barking', isBarking1);
    this.p2Dog.classList.toggle('barking', isBarking2);

    if (isBarking1 && !this.lastBark1) {
      this.showBarkText(this.p1BarkText);
    }
    if (isBarking2 && !this.lastBark2) {
      this.showBarkText(this.p2BarkText);
    }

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
    setTimeout(() => {
      element.classList.add('hidden');
    }, 800);
  }
}
