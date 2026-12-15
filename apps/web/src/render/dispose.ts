import { InstancedMesh, Mesh, Points, Sprite, Texture, type Material, type Object3D } from 'three';

// Shared module materials may be disposed here too; three.js re-uploads them on next use.
export function disposeTree(root: Object3D) {
  root.traverse(o => {
    if (!(o instanceof Mesh || o instanceof Points || o instanceof Sprite)) return;
    if (o instanceof InstancedMesh) o.dispose();
    o.geometry.dispose();
    for (const material of [o.material as Material | Material[]].flat()) {
      for (const value of Object.values(material)) if (value instanceof Texture) value.dispose();
      material.dispose();
    }
  });
}
