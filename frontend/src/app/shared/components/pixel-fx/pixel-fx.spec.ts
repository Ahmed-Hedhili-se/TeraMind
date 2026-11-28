import { TestBed } from '@angular/core/testing';
import { PixelFx } from './pixel-fx';

describe('PixelFx', () => {
  it('should size the element and the strip from the frame size and the scale', async () => {
    const fixture = TestBed.createComponent(PixelFx);
    fixture.componentRef.setInput('src', 'fx/booking-burst.png');
    fixture.componentRef.setInput('frames', 42);
    fixture.componentRef.setInput('frameWidth', 112);
    fixture.componentRef.setInput('frameHeight', 108);
    fixture.componentRef.setInput('scale', 3);
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.getAttribute('aria-hidden')).toBe('true'); // décoratif : ignoré par les lecteurs d'écran
    expect(host.style.width).toBe('336px'); // 112 × 3
    expect(host.style.height).toBe('324px'); // 108 × 3
    expect(host.style.backgroundSize).toBe('14112px 324px'); // 42 images × 112 × 3
    expect(host.style.getPropertyValue('--fx-end')).toBe('-14112px'); // fin de la bande
    expect(host.style.getPropertyValue('--fx-duration')).toBe('1.400s'); // 42 images à 30 par seconde
  });
});
