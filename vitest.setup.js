if (typeof HTMLCanvasElement !== 'undefined') {
  const noop = () => {};
  HTMLCanvasElement.prototype.getContext = function getContext() {
    return {
      canvas: this,
      beginPath: noop,
      moveTo: noop,
      lineTo: noop,
      arc: noop,
      fill: noop,
      stroke: noop,
      clearRect: noop,
      fillRect: noop,
      strokeRect: noop,
      closePath: noop,
      save: noop,
      restore: noop,
      fillStyle: '#000',
      strokeStyle: '#000',
      lineWidth: 1,
      shadowColor: '#000',
      shadowBlur: 0
    };
  };

  if (!HTMLCanvasElement.prototype.getBoundingClientRect) {
    HTMLCanvasElement.prototype.getBoundingClientRect = function getBoundingClientRect() {
      const width = this.width || 0;
      const height = this.height || 0;
      return { left: 0, top: 0, right: width, bottom: height, width, height };
    };
  }
}
