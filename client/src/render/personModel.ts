import * as THREE from 'three';
import { Dog as KitDog, Person as KitPerson, type Hands, type Look, type PeopleStyle } from '../kit/people';

export { doctorLook, fireLook, policeLook, randomLook } from '../kit/people';

/** The people and dogs of the Spidi Kit in the look of this game: light material, the town decides about shadows. */
const STYLE: PeopleStyle = { material: new THREE.MeshLambertMaterial({ vertexColors: true }), castShadow: false };

export class Person extends KitPerson {
  constructor(look: Look, hands?: Hands, phase?: number) {
    super(look, STYLE, hands, phase);
  }
}

export class Dog extends KitDog {
  constructor(kind: number, phase?: number) {
    super(kind, STYLE, phase);
  }
}
