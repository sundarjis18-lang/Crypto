(() => {
  const canvas = document.getElementById('cipher-bg-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const GLYPHS = ['0x4C', '0xF5', 'Σ', 'Δ', 'Ψ', 'K256', '01', 'FF'];

  function renderArchitecturalGrid() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const step = 64;

    // Subtle cream hairline grid on steep-tip background
    ctx.strokeStyle = 'rgba(246, 235, 211, 0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= width; x += step) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, height);
    }
    for (let y = 0; y <= height; y += step) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(width, y + 0.5);
    }
    ctx.stroke();

    // Sparse geometric intersection markers in orange and faint cream coordinates
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.textBaseline = 'middle';

    let index = 0;
    for (let x = step; x < width; x += step * 3) {
      for (let y = step; y < height; y += step * 3) {
        ctx.strokeStyle = 'rgba(245, 124, 0, 0.22)';
        ctx.beginPath();
        ctx.moveTo(x - 4, y + 0.5);
        ctx.lineTo(x + 4, y + 0.5);
        ctx.moveTo(x + 0.5, y - 4);
        ctx.lineTo(x + 0.5, y + 4);
        ctx.stroke();

        if (index % 2 === 0) {
          ctx.fillStyle = 'rgba(246, 235, 211, 0.11)';
          ctx.fillText(GLYPHS[index % GLYPHS.length], x + 8, y - 8);
        }
        index += 1;
      }
    }
  }

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(renderArchitecturalGrid, 120);
  });

  renderArchitecturalGrid();
})();
