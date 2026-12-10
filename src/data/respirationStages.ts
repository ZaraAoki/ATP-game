import { DifficultyConfig, DifficultyId, StageMeta } from '../types/game';

export const DIFFICULTIES: Record<DifficultyId, DifficultyConfig> = {
  guided: {
    id: 'guided',
    label: 'Guided Lab',
    summary: 'Relaxed speed, gentler hazards, and forgiving timing at every step.',
    hazardSpeedMult: 0.72,
    damageMult: 0.65,
    scoreMult: 1.0,
  },
  standard: {
    id: 'standard',
    label: 'Standard Pace',
    summary: 'Balanced 8th-grade challenge from breathing in to ATP release.',
    hazardSpeedMult: 1.0,
    damageMult: 1.0,
    scoreMult: 1.25,
  },
  sprint: {
    id: 'sprint',
    label: 'Exercise Mode',
    summary: 'Fast breathing and rapid heartbeat like sprinting in gym class! 1.6× score.',
    hazardSpeedMult: 1.32,
    damageMult: 1.25,
    scoreMult: 1.6,
  },
};

export const MASTER_EQUATION =
  'Glucose (C₆H₁₂O₆) + 6 O₂  →  6 CO₂ + 6 H₂O + Energy (38 ATP)';

export const RESPIRATION_STAGES: StageMeta[] = [
  {
    index: 0,
    id: 'breathing-in',
    name: 'Breathing In',
    location: 'Diaphragm & Trachea',
    playerRole: 'oxygen',
    controllingLabel: 'Oxygen Air Stream (for Glucose)',
    cellConnectionNote: 'Meanwhile, Glucose is waiting in a muscle cell for fresh O₂.',
    equationStep: 'Inhale: Diaphragm pulls down → Air (21% O₂) rushes into lungs',
    miniGameHint:
      'Hold Space or hold the Inhale button to pull the diaphragm down and catch 6 O₂ spheres while dodging dust specks.',
    scienceSummary:
      'When your diaphragm contracts and moves downward, your chest expands and lowers pressure inside your lungs so outside air rushes down your trachea.',
    imagePath: './src/assets/images/stage_breathing_lungs_1796551034780.jpg',
    quiz: {
      question: 'What happens to your diaphragm when you breathe in?',
      options: [
        'It contracts and moves downward to pull air in',
        'It relaxes and pushes air upward out of the nose',
        'It turns carbon dioxide directly into glucose',
      ],
      correctIndex: 0,
      explanation:
        'Contracting the diaphragm pulls it downward, expanding chest volume so air rushes into the lungs.',
    },
  },
  {
    index: 1,
    id: 'bronchi-bronchioles',
    name: 'Bronchi & Bronchioles',
    location: 'Branching Lung Airways',
    playerRole: 'oxygen',
    controllingLabel: 'Oxygen Cluster (O₂)',
    cellConnectionNote: 'Glucose is ready inside the cell—guide O₂ through the airways.',
    equationStep: 'Trachea → Left & Right Bronchi → Tiny Bronchioles',
    miniGameHint:
      'Steer O₂ through the splitting airway tunnels, hit teal airflow rings for speed, and dodge sticky mucus traps.',
    scienceSummary:
      'Your trachea splits into two main bronchi (one per lung), which branch like upside-down trees into thousands of tiny bronchioles leading to air sacs.',
    imagePath: './src/assets/images/stage_bronchi_airways_1796551033911.jpg',
    quiz: {
      question: 'Which path does inhaled air follow after leaving the trachea?',
      options: [
        'Stomach → Intestines → Alveoli',
        'Bronchi → Smaller Bronchioles → Alveoli',
        'Arteries → Veins → Bronchi',
      ],
      correctIndex: 1,
      explanation:
        'Air moves from the trachea into the two main bronchi, then through narrower bronchioles into the alveoli.',
    },
  },
  {
    index: 2,
    id: 'alveoli-exchange',
    name: 'Alveoli Gas Exchange',
    location: 'Lung Air Sacs → Capillary Wall',
    playerRole: 'oxygen',
    controllingLabel: 'Oxygen (O₂) & Diffusion Control',
    cellConnectionNote: 'Glucose needs O₂ in the blood—cross the thin alveolar wall!',
    equationStep: 'O₂ diffuses into Red Blood Cells · CO₂ exits into Alveoli',
    miniGameHint:
      'Grab O₂ in the alveolus and drop it onto passing Red Blood Cells below while clearing CO₂ bubbles upward.',
    scienceSummary:
      'Alveoli are tiny grape-like air sacs wrapped in thin capillaries. Oxygen diffuses into the blood while carbon dioxide waste diffuses out to be exhaled.',
    imagePath: './src/assets/images/stage_alveoli_exchange_1796551034067.jpg',
    quiz: {
      question: 'Why are alveoli surrounded by tiny blood capillaries?',
      options: [
        'To store extra glucose inside the lungs',
        'So oxygen can enter the blood and carbon dioxide can leave',
        'To pump red blood cells without using the heart',
      ],
      correctIndex: 1,
      explanation:
        'Thin alveolar walls allow oxygen to diffuse into blood capillaries while carbon dioxide diffuses out to be exhaled.',
    },
  },
  {
    index: 3,
    id: 'bloodstream-delivery',
    name: 'Bloodstream Delivery',
    location: 'Arteries & Capillaries',
    playerRole: 'oxygen',
    controllingLabel: 'O₂ on a Red Blood Cell',
    cellConnectionNote: 'Almost there! Deliver O₂ to the waiting Glucose molecule.',
    equationStep: 'Heart pumps O₂-rich Red Blood Cells → Body Tissue Cells',
    miniGameHint:
      'Press Space (or Heartbeat Boost) when the heartbeat ring glows to surge past narrow spots and dock at the body cell.',
    scienceSummary:
      'Oxygen locks onto hemoglobin inside red blood cells. Your heart pumps them through arteries into microscopic capillaries right next to body cells.',
    imagePath: './src/assets/images/stage_bloodstream_rbc_1796551034667.jpg',
    quiz: {
      question: 'Which blood component carries oxygen from the lungs to body cells?',
      options: [
        'Red blood cells using hemoglobin',
        'Platelets clotting at the diaphragm',
        'Mucus lining the trachea',
      ],
      correctIndex: 0,
      explanation:
        'Red blood cells contain hemoglobin, a protein that binds oxygen in the lungs and releases it at body cells.',
    },
  },
  {
    index: 4,
    id: 'cellular-respiration',
    name: 'Cellular Respiration',
    location: 'Body Cell · Cytoplasm & Mitochondria',
    playerRole: 'glucose',
    controllingLabel: 'Glucose (C₆H₁₂O₆) Meeting O₂',
    cellConnectionNote: 'You are Glucose! Combine with the O₂ you just brought in.',
    equationStep: 'C₆H₁₂O₆ + 6 O₂ → 6 CO₂ + 6 H₂O + 38 ATP Energy',
    miniGameHint:
      'As Glucose, grab the Cytoplasm Spark (+2 ATP) and 6 O₂ molecules, then power the 3 nodes inside the Mitochondrion!',
    scienceSummary:
      'Inside the cell, respiration begins in the cytoplasm (+2 ATP) and finishes in the mitochondria—the cell’s powerhouse—producing 38 ATP total energy.',
    imagePath: './src/assets/images/stage_atp_synthase_1796549830397.jpg',
    quiz: {
      question: 'What are the products of cellular respiration from glucose and oxygen?',
      options: [
        'Nitrogen, starch, and lactic acid',
        'Carbon dioxide, water, and ATP energy',
        'Oxygen, chlorophyll, and sunlight',
      ],
      correctIndex: 1,
      explanation:
        'Glucose and oxygen react inside cells to release carbon dioxide, water, and usable ATP energy.',
    },
  },
];

export const HERO_IMAGE_PATH = './src/assets/images/cell_respiration_hero_1796549829081.jpg';
