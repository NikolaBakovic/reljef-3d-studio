import * as THREE from 'three';
import { strToU8, zipSync } from 'three/examples/jsm/libs/fflate.module.js';
import { BAMBU_A1_PROJECT_TEMPLATE } from './bambuA1ProjectTemplate.js';

const BAMBU_STUDIO_VERSION = '02.09.02.65';
const QUANT_SCALE = 10000; // 0.0001 mm welding precision

export const BAMBU_LAYER_PRESETS = {
  '0.4': [
    {
      id: '0.20',
      label: '0.20 mm Brzo',
      printSettingsId: '0.20mm Standard @BBL A1',
      layerHeight: '0.2',
      initialLayerHeight: '0.2',
    },
    {
      id: '0.16',
      label: '0.16 mm Optimal',
      printSettingsId: '0.16mm Optimal @BBL A1',
      layerHeight: '0.16',
      initialLayerHeight: '0.2',
    },
    {
      id: '0.12',
      label: '0.12 mm Fino',
      printSettingsId: '0.12mm Fine @BBL A1',
      layerHeight: '0.12',
      initialLayerHeight: '0.2',
    },
  ],
  '0.2': [
    {
      id: '0.10',
      label: '0.10 mm Standard',
      printSettingsId: '0.10mm Standard @BBL A1 0.2 nozzle',
      layerHeight: '0.1',
      initialLayerHeight: '0.1',
    },
    {
      id: '0.08',
      label: '0.08 mm HQ',
      printSettingsId: '0.08mm High Quality @BBL A1 0.2 nozzle',
      layerHeight: '0.08',
      initialLayerHeight: '0.1',
    },
  ],
};

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function fmtCoord(v) {
  const n = Number(v.toFixed(4));
  return Object.is(n, -0) ? '0' : String(n);
}

function normalizeHex(hex) {
  const raw = String(hex ?? '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(raw)) {
    const [, r, g, b] = raw;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return '#FFFFFF';
}

function makeUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function getIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function extractWeldedMesh(printMesh) {
  const isMesh = Boolean(printMesh?.isMesh || (printMesh?.geometry && printMesh?.matrixWorld));
  const geometry = isMesh ? printMesh.geometry : printMesh;
  if (!geometry?.attributes?.position) {
    throw new Error('Nema validne geometrije za Bambu .3mf eksport.');
  }

  let matrix = null;
  if (isMesh && typeof printMesh.updateMatrixWorld === 'function') {
    printMesh.updateMatrixWorld(true);
    matrix = printMesh.matrixWorld;
  }

  const pos = geometry.attributes.position;
  const idx = geometry.index;
  const totalCorners = idx ? idx.count : pos.count;
  const triCountRaw = Math.floor(totalCorners / 3);
  if (triCountRaw <= 0) {
    throw new Error('Geometrija modela nema trouglova za eksport.');
  }

  const tempV = new THREE.Vector3();

  // First pass: finite bounding box
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  const samplePos = (vertIndex) => {
    tempV.fromBufferAttribute(pos, vertIndex);
    if (matrix) tempV.applyMatrix4(matrix);
    return tempV;
  };

  for (let t = 0; t < triCountRaw; t++) {
    const base = t * 3;
    const aIdx = idx ? idx.getX(base) : base;
    const bIdx = idx ? idx.getX(base + 1) : base + 1;
    const cIdx = idx ? idx.getX(base + 2) : base + 2;

    const a = samplePos(aIdx);
    const ax = a.x, ay = a.y, az = a.z;
    const b = samplePos(bIdx);
    const bx = b.x, by = b.y, bz = b.z;
    const c = samplePos(cIdx);
    const cx = c.x, cy = c.y, cz = c.z;

    if (
      !Number.isFinite(ax) || !Number.isFinite(ay) || !Number.isFinite(az) ||
      !Number.isFinite(bx) || !Number.isFinite(by) || !Number.isFinite(bz) ||
      !Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(cz)
    ) {
      continue;
    }

    if (ax < minX) minX = ax;
    if (ax > maxX) maxX = ax;
    if (ay < minY) minY = ay;
    if (ay > maxY) maxY = ay;
    if (az < minZ) minZ = az;
    if (az > maxZ) maxZ = az;

    if (bx < minX) minX = bx;
    if (bx > maxX) maxX = bx;
    if (by < minY) minY = by;
    if (by > maxY) maxY = by;
    if (bz < minZ) minZ = bz;
    if (bz > maxZ) maxZ = bz;

    if (cx < minX) minX = cx;
    if (cx > maxX) maxX = cx;
    if (cy < minY) minY = cy;
    if (cy > maxY) maxY = cy;
    if (cz < minZ) minZ = cz;
    if (cz > maxZ) maxZ = cz;
  }

  if (!Number.isFinite(minX) || !Number.isFinite(maxX)) {
    throw new Error('Geometrija modela sadrži samo nevažeće koordinate.');
  }

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const centerZ = (minZ + maxZ) / 2;
  const zHalf = (maxZ - minZ) / 2;

  // Second pass: weld vertices quantized to 0.0001 mm relative to center
  const vertMap = new Map();
  const vertexLines = [];
  const triangleLines = [];
  let vertexCount = 0;
  let triangleCount = 0;

  const getOrAddVertex = (vx, vy, vz) => {
    const rx = vx - centerX;
    const ry = vy - centerY;
    const rz = vz - centerZ;
    const qx = Math.round(rx * QUANT_SCALE);
    const qy = Math.round(ry * QUANT_SCALE);
    const qz = Math.round(rz * QUANT_SCALE);
    const key = `${qx},${qy},${qz}`;
    let vIdx = vertMap.get(key);
    if (vIdx === undefined) {
      vIdx = vertexCount++;
      vertMap.set(key, vIdx);
      vertexLines.push(
        `     <vertex x="${fmtCoord(qx / QUANT_SCALE)}" y="${fmtCoord(qy / QUANT_SCALE)}" z="${fmtCoord(qz / QUANT_SCALE)}"/>\n`
      );
    }
    return vIdx;
  };

  for (let t = 0; t < triCountRaw; t++) {
    const base = t * 3;
    const aIdx = idx ? idx.getX(base) : base;
    const bIdx = idx ? idx.getX(base + 1) : base + 1;
    const cIdx = idx ? idx.getX(base + 2) : base + 2;

    const a = samplePos(aIdx);
    const ax = a.x, ay = a.y, az = a.z;
    const b = samplePos(bIdx);
    const bx = b.x, by = b.y, bz = b.z;
    const c = samplePos(cIdx);
    const cx = c.x, cy = c.y, cz = c.z;

    if (
      !Number.isFinite(ax) || !Number.isFinite(ay) || !Number.isFinite(az) ||
      !Number.isFinite(bx) || !Number.isFinite(by) || !Number.isFinite(bz) ||
      !Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(cz)
    ) {
      continue;
    }

    const i0 = getOrAddVertex(ax, ay, az);
    const i1 = getOrAddVertex(bx, by, bz);
    const i2 = getOrAddVertex(cx, cy, cz);

    if (i0 === i1 || i1 === i2 || i0 === i2) {
      continue;
    }

    triangleLines.push(`     <triangle v1="${i0}" v2="${i1}" v3="${i2}"/>\n`);
    triangleCount++;
  }

  if (triangleCount === 0) {
    throw new Error('Nema validnih trouglova nakon provere geometrije.');
  }

  return {
    vertexLines,
    triangleLines,
    vertexCount,
    triangleCount,
    zHalf,
    dimensionsMm: {
      x: Number((maxX - minX).toFixed(2)),
      y: Number((maxY - minY).toFixed(2)),
      z: Number((maxZ - minZ).toFixed(2)),
    },
  };
}

export function exportBambuProject3MF(printMesh, options = {}) {
  const {
    modelName = 'maketa-reljef',
    nozzleMm = 0.4,
    layerPresetId,
    filamentHex = '#FFFFFF',
    filamentName = 'Ivory White',
    wallGenerator = 'arachne',
    sparseInfillPattern = 'lightning',
    sparseInfillDensity = '15%',
    topShellLayers,
    bottomShellLayers,
    wallLoops,
    enableSupport = false,
    brimType = 'no_brim',
    plateCenterMm = 128,
    fastLineWidthMm,
    customProcessSettings,
  } = options;

  const nozzleKey = Number(nozzleMm) >= 0.35 ? '0.4' : '0.2';
  const presets = BAMBU_LAYER_PRESETS[nozzleKey];
  const defaultPresetId = nozzleKey === '0.4' ? '0.16' : '0.10';
  const layerPreset =
    nozzleKey === '0.4' && layerPresetId === '0.28'
      ? {
          id: '0.28',
          label: '0.28 mm Extra Draft',
          printSettingsId: '0.28mm Extra Draft @BBL A1',
          layerHeight: '0.28',
          initialLayerHeight: '0.24',
        }
      : nozzleKey === '0.4' && layerPresetId === '0.24'
        ? {
            id: '0.24',
            label: '0.24 mm Draft',
            printSettingsId: '0.24mm Draft @BBL A1',
            layerHeight: '0.24',
            initialLayerHeight: '0.24',
          }
        : presets.find((p) => p.id === layerPresetId) ||
          presets.find((p) => p.id === defaultPresetId) ||
          presets[0];

  const cleanBaseName = String(modelName || 'maketa-reljef')
    .replace(/\.[^/.]+$/, '')
    .replace(/[<>:"/\\|?*]+/g, '-')
    .trim() || 'maketa-reljef';
  const displayFileName = `${cleanBaseName}.stl`;
  const safeTitle = escapeXml(cleanBaseName);
  const safeDisplayFile = escapeXml(displayFileName);
  const hexColor = normalizeHex(filamentHex);
  const dateStr = getIsoDate();

  const mesh = extractWeldedMesh(printMesh);
  const zHalfStr = fmtCoord(mesh.zHalf);

  const printerSettingsId =
    nozzleKey === '0.4' ? 'Bambu Lab A1 0.4 nozzle' : 'Bambu Lab A1 0.2 nozzle';
  const filamentProfileName = 'Bambu PLA Matte';
  const filamentSettingsId =
    nozzleKey === '0.4'
      ? 'Bambu PLA Matte @BBL A1'
      : 'Bambu PLA Matte @BBL A1 0.2 nozzle';
  const safeFilamentName = escapeXml(filamentName);

  const objectModelUuid = makeUuid();
  const assemblyUuid = makeUuid();
  const componentUuid = makeUuid();
  const buildUuid = makeUuid();
  const buildItemUuid = makeUuid();
  const partUuid = makeUuid();

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
 <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
 <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
 <Default Extension="png" ContentType="image/png"/>
 <Default Extension="gcode" ContentType="text/x.gcode"/>
</Types>
`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
 <Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
</Relationships>
`;

  const modelRelsXml = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
 <Relationship Target="/3D/Objects/object_1.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
</Relationships>
`;

  const objectModelParts = [
    `<?xml version="1.0" encoding="UTF-8"?>\n`,
    `<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p">\n`,
    ` <metadata name="BambuStudio:3mfVersion">1</metadata>\n`,
    ` <resources>\n`,
    `  <object id="1" p:UUID="${objectModelUuid}" type="model">\n`,
    `   <mesh>\n`,
    `    <vertices>\n`,
    ...mesh.vertexLines,
    `    </vertices>\n`,
    `    <triangles>\n`,
    ...mesh.triangleLines,
    `    </triangles>\n`,
    `   </mesh>\n`,
    `  </object>\n`,
    ` </resources>\n`,
    ` <build/>\n`,
    `</model>\n`,
  ];
  const objectModelXml = objectModelParts.join('');

  const mainModelXml = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p">
 <metadata name="Application">BambuStudio-${BAMBU_STUDIO_VERSION}</metadata>
 <metadata name="BambuStudio:3mfVersion">1</metadata>
 <metadata name="Copyright"></metadata>
 <metadata name="CreationDate">${dateStr}</metadata>
 <metadata name="Description">MAKETA 3D Studio print-ready relief project for Bambu Lab A1 (${filamentProfileName} - ${safeFilamentName})</metadata>
 <metadata name="Designer">MAKETA 3D Studio</metadata>
 <metadata name="DesignerCover"></metadata>
 <metadata name="DesignerUserId"></metadata>
 <metadata name="License"></metadata>
 <metadata name="ModificationDate">${dateStr}</metadata>
 <metadata name="Origin"></metadata>
 <metadata name="ProfileCover"></metadata>
 <metadata name="ProfileDescription"></metadata>
 <metadata name="ProfileTitle">${safeTitle}</metadata>
 <metadata name="Title">${safeTitle}</metadata>
 <resources>
  <object id="2" p:UUID="${assemblyUuid}" type="model">
   <components>
    <component p:path="/3D/Objects/object_1.model" objectid="1" p:UUID="${componentUuid}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/>
   </components>
  </object>
 </resources>
 <build p:UUID="${buildUuid}">
  <item objectid="2" p:UUID="${buildItemUuid}" transform="1 0 0 0 1 0 0 0 1 ${plateCenterMm} ${plateCenterMm} ${zHalfStr}" printable="1"/>
 </build>
</model>
`;

  const modelSettingsXml = `<?xml version="1.0" encoding="UTF-8"?>
<config>
  <object id="2">
    <metadata key="name" value="${safeDisplayFile}"/>
    <metadata key="extruder" value="1"/>
    <metadata face_count="${mesh.triangleCount}"/>
    <part id="1" subtype="normal_part" uuid="${partUuid}">
      <metadata key="name" value="${safeDisplayFile}"/>
      <metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/>
      <metadata key="source_file" value="${safeDisplayFile}"/>
      <metadata key="source_object_id" value="0"/>
      <metadata key="source_volume_id" value="0"/>
      <metadata key="source_offset_x" value="0"/>
      <metadata key="source_offset_y" value="0"/>
      <metadata key="source_offset_z" value="${zHalfStr}"/>
      <mesh_stat face_count="${mesh.triangleCount}" edges_fixed="0" degenerate_facets="0" facets_removed="0" facets_reversed="0" backwards_edges="0"/>
    </part>
  </object>
  <plate>
    <metadata key="plater_id" value="1"/>
    <metadata key="plater_name" value=""/>
    <metadata key="locked" value="false"/>
    <metadata key="filament_map_mode" value="Auto For Flush"/>
    <metadata key="filament_maps" value="1"/>
    <metadata key="filament_volume_maps" value="0"/>
    <model_instance>
      <metadata key="object_id" value="2"/>
      <metadata key="instance_id" value="0"/>
      <metadata key="identify_id" value="72"/>
    </model_instance>
  </plate>
  <assemble>
   <assemble_item object_id="2" instance_id="0" transform="1 0 0 0 1 0 0 0 1 0 0 ${zHalfStr}" offset="0 0 0" />
   <assemble_item object_id="2" volume_id="0" transform="1 0 0 0 1 0 0 0 1 0 0 0" />
  </assemble>
</config>
`;

  const effectiveTopShellLayers = topShellLayers ?? (nozzleKey === '0.4' ? 3 : 5);
  const effectiveBottomShellLayers = bottomShellLayers ?? (nozzleKey === '0.4' ? 2 : 4);
  const effectiveWallLoops = wallLoops ?? 3;

  const processOverrides = [
    'bottom_shell_layers',
    'brim_type',
    'enable_support',
    'outer_wall_speed',
    'sparse_infill_density',
    'sparse_infill_pattern',
    'top_shell_layers',
    'wall_generator',
    'wall_loops',
  ];
  if (enableSupport) {
    processOverrides.push('support_on_build_plate_only', 'support_type');
  }
  const filamentOverrides = [
    'nozzle_temperature',
    'nozzle_temperature_initial_layer',
    'slow_down_layer_time',
  ];
  const machineOverrides = ['retraction_length', 'z_hop', 'z_hop_types'];

  const projectSettings = JSON.parse(JSON.stringify(BAMBU_A1_PROJECT_TEMPLATE));
  Object.assign(projectSettings, {
    from: 'project',
    name: 'project_settings',
    version: BAMBU_STUDIO_VERSION,
    printer_model: 'Bambu Lab A1',
    curr_bed_type: 'Textured PEI Plate',
    default_print_profile: layerPreset.printSettingsId,
    print_settings_id: layerPreset.printSettingsId,
    filament_colour: [hexColor],
    filament_notes: `${filamentProfileName} (${filamentName})`,
    nozzle_temperature: ['208'],
    nozzle_temperature_initial_layer: ['215'],
    retraction_length: ['1.0'],
    z_hop: ['0.2'],
    z_hop_types: ['Normal Lift'],
    slow_down_layer_time: ['12'],
    outer_wall_speed: ['100'],
    layer_height: layerPreset.layerHeight,
    initial_layer_print_height: layerPreset.initialLayerHeight,
    wall_generator: String(wallGenerator),
    wall_loops: String(effectiveWallLoops),
    sparse_infill_pattern: String(sparseInfillPattern),
    sparse_infill_density: String(sparseInfillDensity),
    top_shell_layers: String(effectiveTopShellLayers),
    bottom_shell_layers: String(effectiveBottomShellLayers),
    enable_support: enableSupport ? '1' : '0',
    ...(enableSupport
      ? {
          support_type: 'tree(auto)',
          support_on_build_plate_only: '1',
        }
      : {}),
    brim_type: String(brimType),
    different_settings_to_system: [
      processOverrides.join(';'),
      filamentOverrides.join(';'),
      machineOverrides.join(';'),
    ],
  });

  if (customProcessSettings && typeof customProcessSettings === 'object') {
    for (const [k, v] of Object.entries(customProcessSettings)) {
      projectSettings[k] = v;
      if (!processOverrides.includes(k)) {
        processOverrides.push(k);
      }
    }
    projectSettings.different_settings_to_system = [
      processOverrides.join(';'),
      filamentOverrides.join(';'),
      machineOverrides.join(';'),
    ];
  }

  if (nozzleKey === '0.4') {
    Object.assign(projectSettings, {
      printer_settings_id: 'Bambu Lab A1 0.4 nozzle',
      printer_variant: '0.4',
      nozzle_diameter: ['0.4'],
      extruder_nozzle_diameter: ['0.4'],
      filament_diameter_map: ['0.4'],
      print_compatible_printers: ['Bambu Lab A1 0.4 nozzle'],
      default_filament_profile: ['Bambu PLA Matte @BBL A1'],
      filament_settings_id: ['Bambu PLA Matte @BBL A1'],
      filament_ids: ['GFA01'],
      filament_density: ['1.32'],
      filament_max_volumetric_speed: ['22'],
    });
    if (fastLineWidthMm && Number(fastLineWidthMm) > 0.4) {
      const lw = String(Number(fastLineWidthMm).toFixed(2));
      Object.assign(projectSettings, {
        line_width: lw,
        sparse_infill_line_width: lw,
        internal_solid_infill_line_width: lw,
        top_surface_line_width: lw,
        initial_layer_line_width: lw,
        initial_layer_infill_line_width: lw,
      });
    }
  } else {
    Object.assign(projectSettings, {
      printer_settings_id: 'Bambu Lab A1 0.2 nozzle',
      printer_variant: '0.2',
      nozzle_diameter: ['0.2'],
      extruder_nozzle_diameter: ['0.2'],
      filament_diameter_map: ['0.2'],
      print_compatible_printers: ['Bambu Lab A1 0.2 nozzle'],
      min_layer_height: ['0.04'],
      max_layer_height: ['0.14'],
      upward_compatible_machine: [],
      default_filament_profile: ['Bambu PLA Matte @BBL A1 0.2 nozzle'],
      filament_settings_id: ['Bambu PLA Matte @BBL A1 0.2 nozzle'],
      filament_ids: ['GFA01'],
      filament_density: ['1.32'],
      filament_max_volumetric_speed: ['2'],
      line_width: '0.22',
      outer_wall_line_width: '0.22',
      inner_wall_line_width: '0.22',
      sparse_infill_line_width: '0.22',
      skeleton_infill_line_width: '0.22',
      skin_infill_line_width: '0.22',
      internal_solid_infill_line_width: '0.22',
      top_surface_line_width: '0.22',
      support_line_width: '0.22',
      initial_layer_line_width: '0.25',
      initial_layer_infill_line_width: '0.25',
      ironing_inset: '0.11',
    });
  }

  const projectSettingsJson = JSON.stringify(projectSettings, null, 4);

  const sliceInfoXml = `<?xml version="1.0" encoding="UTF-8"?>
<config>
  <header>
    <header_item key="X-BBL-Client-Type" value="slicer"/>
    <header_item key="X-BBL-Client-Version" value="${BAMBU_STUDIO_VERSION}"/>
  </header>
</config>
`;

  const filamentSequenceJson = JSON.stringify({
    plate_1: { nozzle_sequence: [], optimal_assignment: [], sequence: [] },
  });

  const files = {
    '[Content_Types].xml': strToU8(contentTypesXml),
    '_rels/.rels': strToU8(rootRelsXml),
    '3D/_rels/3dmodel.model.rels': strToU8(modelRelsXml),
    '3D/3dmodel.model': strToU8(mainModelXml),
    '3D/Objects/object_1.model': strToU8(objectModelXml),
    'Metadata/project_settings.config': strToU8(projectSettingsJson),
    'Metadata/model_settings.config': strToU8(modelSettingsXml),
    'Metadata/slice_info.config': strToU8(sliceInfoXml),
    'Metadata/filament_sequence.json': strToU8(filamentSequenceJson),
  };

  const zipped = zipSync(files, { level: 4 });
  const blob = new Blob([zipped], { type: 'model/3mf' });

  return {
    blob,
    bytes: zipped,
    sizeBytes: zipped.byteLength,
    vertexCount: mesh.vertexCount,
    triangleCount: mesh.triangleCount,
    dimensionsMm: mesh.dimensionsMm,
    profileSummary: {
      printerSettingsId,
      printSettingsId: layerPreset.printSettingsId,
      filamentSettingsId,
      filamentProfile: filamentProfileName,
      filamentColorName: filamentName,
      nozzleMm: Number(nozzleKey),
      layerHeight: layerPreset.layerHeight,
      nozzleTemperature: 208,
      nozzleTemperatureInitialLayer: 215,
      retractionLength: 1.0,
      zHop: 0.2,
      zHopTypes: 'Normal Lift',
      slowDownLayerTime: 12,
      outerWallSpeed: 100,
      wallGenerator: String(wallGenerator),
      sparseInfillPattern: String(sparseInfillPattern),
      sparseInfillDensity: String(sparseInfillDensity),
      topShellLayers: Number(effectiveTopShellLayers),
      bottomShellLayers: Number(effectiveBottomShellLayers),
      wallLoops: Number(effectiveWallLoops),
      enableSupport: Boolean(enableSupport),
      brimType: String(brimType),
    },
  };
}
