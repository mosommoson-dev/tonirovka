import * as THREE from 'three';

export class GameScene {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({
      canvas, antialias: true, powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#06070d');
    this.scene.fog = new THREE.FogExp2('#0a0c1a', 0.012);

    this.camera = new THREE.PerspectiveCamera(
      62, window.innerWidth / window.innerHeight, 0.1, 1500,
    );
    this.camera.position.set(0, 6, 12);

    // ──── lights ────
    this.ambient = new THREE.HemisphereLight('#5a6890', '#1a1c2c', 0.55);
    this.scene.add(this.ambient);

    this.moon = new THREE.DirectionalLight('#9bb1ff', 0.55);
    this.moon.position.set(-80, 120, 60);
    this.moon.castShadow = true;
    this.moon.shadow.camera.left = -120;
    this.moon.shadow.camera.right = 120;
    this.moon.shadow.camera.top = 120;
    this.moon.shadow.camera.bottom = -120;
    this.moon.shadow.camera.near = 1;
    this.moon.shadow.camera.far = 350;
    this.moon.shadow.mapSize.set(1024, 1024);
    this.moon.shadow.bias = -0.0008;
    this.scene.add(this.moon);

    // exhaust fog backlight
    this.streetGlow = new THREE.PointLight('#ff8a4d', 0.0, 60, 2.0);
    this.scene.add(this.streetGlow);

    window.addEventListener('resize', () => this.onResize());
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  setTimeOfDay(t01) {
    // 0 = midnight, 0.5 = noon, 1 = midnight again
    // Default game state stays around 0.05 (deep night). We'll allow toggle to 0.5.
    const isDay = t01 > 0.18 && t01 < 0.82;
    if (isDay) {
      this.scene.background = new THREE.Color('#7ea0d6');
      this.scene.fog = new THREE.FogExp2('#a7c0e6', 0.0035);
      this.ambient.color.set('#cfd9f2');
      this.ambient.groundColor.set('#5a5040');
      this.ambient.intensity = 1.0;
      this.moon.color.set('#fff8e0');
      this.moon.intensity = 1.4;
      this.renderer.toneMappingExposure = 1.0;
    } else {
      this.scene.background = new THREE.Color('#06070d');
      this.scene.fog = new THREE.FogExp2('#0a0c1a', 0.012);
      this.ambient.color.set('#7a85a8');
      this.ambient.groundColor.set('#1c1f2e');
      this.ambient.intensity = 0.78;
      this.moon.color.set('#9bb1ff');
      this.moon.intensity = 0.65;
      this.renderer.toneMappingExposure = 1.25;
    }
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
