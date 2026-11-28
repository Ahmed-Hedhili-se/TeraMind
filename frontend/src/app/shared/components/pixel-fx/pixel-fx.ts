import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-pixel-fx', // usage : <app-pixel-fx src="fx/booking-burst.png" [frames]="42" [frameWidth]="112" [frameHeight]="108" />
  template: '',
  host: {
    class: 'pixel-fx', // styles et animation : styles.css (section « Effets pixel art »)
    'aria-hidden': 'true', // purement décoratif : ignoré par les lecteurs d'écran
    '[style.width.px]': 'frameWidth() * scale()',
    '[style.height.px]': 'frameHeight() * scale()',
    '[style.background-image]': "'url(' + src() + ')'",
    '[style.background-size]': 'stripSize()',
    '[style.--fx-end]': 'endPosition()',
    '[style.--fx-steps]': 'frames()',
    '[style.--fx-duration]': 'duration()',
    '[style.--fx-delay]': "delay() + 'ms'",
  },
})
export class PixelFx {
  // joue une animation pixel art (bande d'images produite avec PixelFX) en CSS pur, sans bibliothèque
  readonly src = input.required<string>(); // image : toutes les étapes de l'animation côte à côte, sur une ligne
  readonly frames = input.required<number>(); // nombre d'images dans la bande
  readonly frameWidth = input.required<number>(); // taille d'une image, en pixels d'origine
  readonly frameHeight = input.required<number>();
  readonly fps = input(30); // images par seconde
  readonly scale = input(2); // agrandissement en nombres entiers : les pixels restent nets
  readonly delay = input(0); // attente avant de jouer (ms)

  protected readonly stripSize = computed(
    () =>
      `${this.frameWidth() * this.frames() * this.scale()}px ${this.frameHeight() * this.scale()}px`,
  );
  protected readonly endPosition = computed(
    () => `-${this.frameWidth() * this.frames() * this.scale()}px`,
  ); // décalage final : la bande entière
  protected readonly duration = computed(() => `${(this.frames() / this.fps()).toFixed(3)}s`); // durée réelle de l'effet
}
