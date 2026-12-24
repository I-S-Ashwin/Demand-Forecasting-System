# 3D sources and credits

The project includes the converted mesh data, textures and lighting needed for offline Blender rebuilds. The scripts do not fetch assets at runtime.

- [MakeHuman](https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md) supplies the CC0 [HM08 base mesh](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/3dobjs/base.obj). The original asset identifies Data Collection AB, Joel Palmius and Jonas Hauquier. Head and hand sections were extracted and fitted to the game's joint hierarchy.
- Adult form targets come from [MPFB](https://github.com/makehumancommunity/mpfb2/tree/master/src/mpfb/data/targets/macrodetails). The derived vertices are in anatomy.json. No MPFB program code is bundled.
- The [MakeHuman system assets CC0 pack](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html) supplies two young adult diffuse maps, low-poly eyes with the brown iris texture and hair models short02 and short04. The maps were resized and converted for browser delivery.
- [Kloppenheim 06](https://polyhaven.com/a/kloppenheim_06) by Poly Haven, CC0, provides the 1K outdoor environment in frontend/public/sun.hdr. The panorama is lighting reference material. It does not depict Quito.
- The street, retail spaces, products, vehicles, clothing and seven camera tracks were designed for this project. The city is fictionalized. Product labels are decorative. Sales, demand and inventory are still driven by the existing backend.

## Regeneration

With Blender 5.2, run `blender -b --factory-startup --python-exit-code 1 -P blender/build.py` and then the same with `blender/cast.py` from the project folder. Then compress `quito.glb` and `crew.glb` in `frontend/public` (from 52 MB to 8 MB), and run `npm run build` in `frontend`:

```powershell
npx @gltf-transform/cli@4.5.1 optimize in.glb out.glb --compress draco --simplify false --instance false --flatten false --join false --palette false --prune false --texture-compress webp --texture-size 4096
```

The app opens these files with the Draco decoder from three.js (Apache 2.0), in `frontend/public/draco`. The following preparation steps are optional.

To regenerate the geometry inputs with Python, NumPy and Pillow, put base.obj and the system asset ZIP renamed to system.zip in a separate working directory. Save the MPFB files caucasian-female-young.target.gz and caucasian-male-young.target.gz there as female.gz and male.gz. From that folder run prepare_faces.py by absolute path. The output goes beside the script.

To regenerate original packaging and building surface maps on Windows, run surfaces.py with NumPy, Pillow and the Arial Bold and Georgia Bold system fonts available.

The Market timeline runs at 30 frames per second over frames 1–1470. The browser interpolates the seven paths in camera.json, performs lighting and post-processing and places animated actors from Crew.blend. Crew contains overlapping wardrobe options for customization. The web player shows a single face and coiffure at a time. The two files are separate production sources. Use Watch intro in the game to see the final combined film.
