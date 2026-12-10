export interface ConsultationTriageResult {
  identifiedConcern: string;
  identifiedSpecialization: string;
  urgencyLevel: 'routine' | 'priority' | 'urgent';
  confidence: number;
  aiSummary: string;
  recommendedActions: string[];
  engine: 'gemini' | 'clinical-nlp';
}

export interface EmergencyTriageResult {
  emergencyCategory: string;
  severity: 'high' | 'critical';
  recommendedSpecialty: string;
  firstAidGuidance: string[];
  engine: 'gemini' | 'clinical-nlp';
}

export const MEDICAL_SPECIALIZATIONS = [
  'General Medicine',
  'Cardiology',
  'Dermatology',
  'Neurology',
  'Pediatrics',
  'Orthopedics',
  'Psychiatry',
  'Ophthalmology',
  'ENT',
  'Gynecology',
  'Pulmonology',
  'Gastroenterology',
  'Emergency Medicine',
] as const;

interface SpecialtyRule {
  specialization: string;
  concernLabel: string;
  keywords: { term: string; weight: number }[];
  urgentKeywords?: string[];
  actions: string[];
}

const SPECIALTY_RULES: SpecialtyRule[] = [
  {
    specialization: 'Cardiology',
    concernLabel: 'Cardiovascular / Chest Symptoms',
    keywords: [
      { term: 'chest pain', weight: 5 },
      { term: 'chest tightness', weight: 5 },
      { term: 'palpitation', weight: 4 },
      { term: 'heart racing', weight: 4 },
      { term: 'irregular heartbeat', weight: 4 },
      { term: 'blood pressure', weight: 3 },
      { term: 'hypertension', weight: 3 },
      { term: 'angina', weight: 5 },
      { term: 'shortness of breath', weight: 3 },
      { term: 'left arm pain', weight: 5 },
      { term: 'heart', weight: 2 },
    ],
    urgentKeywords: ['chest pain', 'chest tightness', 'left arm pain', 'crushing pain', 'fainting'],
    actions: [
      'Sit upright and remain calm while awaiting specialist acceptance',
      'Keep your Health Passport blood pressure and medication history updated',
      'If chest pain radiates or breathing worsens, trigger Emergency SOS immediately',
    ],
  },
  {
    specialization: 'Pulmonology',
    concernLabel: 'Respiratory / Pulmonary Symptoms',
    keywords: [
      { term: 'wheezing', weight: 4 },
      { term: 'asthma', weight: 5 },
      { term: 'inhaler', weight: 4 },
      { term: 'chronic cough', weight: 4 },
      { term: 'shortness of breath', weight: 4 },
      { term: 'difficulty breathing', weight: 5 },
      { term: 'bronchitis', weight: 4 },
      { term: 'lungs', weight: 3 },
      { term: 'phlegm', weight: 3 },
      { term: 'oxygen', weight: 3 },
    ],
    urgentKeywords: ['difficulty breathing', 'cannot breathe', 'blue lips', 'severe wheezing'],
    actions: [
      'Stay in a well-ventilated space and avoid smoke or dust triggers',
      'Keep rescue inhaler or pulse oximeter readings ready for the doctor',
    ],
  },
  {
    specialization: 'Neurology',
    concernLabel: 'Neurological / Headache Symptoms',
    keywords: [
      { term: 'migraine', weight: 5 },
      { term: 'severe headache', weight: 4 },
      { term: 'seizure', weight: 5 },
      { term: 'dizziness', weight: 3 },
      { term: 'vertigo', weight: 4 },
      { term: 'numbness', weight: 4 },
      { term: 'tingling', weight: 3 },
      { term: 'slurred speech', weight: 5 },
      { term: 'memory loss', weight: 4 },
      { term: 'tremor', weight: 4 },
      { term: 'headache', weight: 2 },
    ],
    urgentKeywords: ['seizure', 'slurred speech', 'sudden weakness', 'worst headache', 'paralysis'],
    actions: [
      'Rest in a dimly lit, quiet room if experiencing migraine or vertigo',
      'Note onset time of neurological symptoms for your neurologist',
    ],
  },
  {
    specialization: 'Dermatology',
    concernLabel: 'Dermatological / Skin Condition',
    keywords: [
      { term: 'rash', weight: 4 },
      { term: 'eczema', weight: 5 },
      { term: 'acne', weight: 4 },
      { term: 'itching', weight: 3 },
      { term: 'hives', weight: 4 },
      { term: 'psoriasis', weight: 5 },
      { term: 'skin', weight: 2 },
      { term: 'blister', weight: 4 },
      { term: 'fungal', weight: 4 },
      { term: 'hair loss', weight: 3 },
      { term: 'allergic rash', weight: 4 },
    ],
    urgentKeywords: ['swelling throat', 'rapidly spreading hives'],
    actions: [
      'Avoid scratching or applying unprescribed steroid creams before review',
      'Record any new cosmetics, foods, or medications in your Allergies section',
    ],
  },
  {
    specialization: 'Orthopedics',
    concernLabel: 'Musculoskeletal / Joint & Bone Concern',
    keywords: [
      { term: 'fracture', weight: 5 },
      { term: 'sprain', weight: 4 },
      { term: 'joint pain', weight: 4 },
      { term: 'knee pain', weight: 4 },
      { term: 'back pain', weight: 4 },
      { term: 'neck pain', weight: 3 },
      { term: 'shoulder pain', weight: 4 },
      { term: 'swollen joint', weight: 4 },
      { term: 'bone', weight: 3 },
      { term: 'ligament', weight: 4 },
      { term: 'arthritis', weight: 4 },
    ],
    urgentKeywords: ['open fracture', 'cannot move', 'severe deformity', 'spine injury'],
    actions: [
      'Immobilize the affected limb or joint and avoid bearing weight',
      'Apply a cold pack wrapped in cloth if swelling is present',
    ],
  },
  {
    specialization: 'Gastroenterology',
    concernLabel: 'Gastrointestinal / Digestive Symptoms',
    keywords: [
      { term: 'stomach pain', weight: 4 },
      { term: 'abdominal pain', weight: 4 },
      { term: 'acid reflux', weight: 4 },
      { term: 'acidity', weight: 4 },
      { term: 'nausea', weight: 3 },
      { term: 'vomiting', weight: 4 },
      { term: 'diarrhea', weight: 4 },
      { term: 'constipation', weight: 4 },
      { term: 'bloating', weight: 3 },
      { term: 'ulcer', weight: 4 },
      { term: 'liver', weight: 3 },
      { term: 'jaundice', weight: 5 },
    ],
    urgentKeywords: ['vomiting blood', 'severe abdominal pain', 'black stool'],
    actions: [
      'Sip oral rehydration fluids slowly if experiencing nausea or diarrhea',
      'Avoid spicy food or NSAID painkillers until evaluated',
    ],
  },
  {
    specialization: 'Ophthalmology',
    concernLabel: 'Ophthalmic / Vision Concern',
    keywords: [
      { term: 'blurred vision', weight: 5 },
      { term: 'eye pain', weight: 5 },
      { term: 'red eye', weight: 4 },
      { term: 'vision loss', weight: 5 },
      { term: 'double vision', weight: 5 },
      { term: 'eye discharge', weight: 4 },
      { term: 'dry eyes', weight: 3 },
      { term: 'eye', weight: 2 },
    ],
    urgentKeywords: ['vision loss', 'sudden blindness', 'chemical in eye'],
    actions: [
      'Do not rub your eyes and remove contact lenses if wearing any',
      'Avoid bright screens while waiting for the ophthalmologist',
    ],
  },
  {
    specialization: 'ENT',
    concernLabel: 'Ear, Nose & Throat Symptoms',
    keywords: [
      { term: 'ear pain', weight: 5 },
      { term: 'sore throat', weight: 4 },
      { term: 'sinus', weight: 4 },
      { term: 'nasal congestion', weight: 4 },
      { term: 'hearing loss', weight: 5 },
      { term: 'tinnitus', weight: 4 },
      { term: 'tonsils', weight: 4 },
      { term: 'nosebleed', weight: 4 },
      { term: 'ear infection', weight: 5 },
    ],
    urgentKeywords: ['severe nosebleed', 'trouble swallowing air'],
    actions: [
      'Stay hydrated with warm fluids for throat discomfort',
      'Avoid inserting objects or cotton swabs into the ear canal',
    ],
  },
  {
    specialization: 'Psychiatry',
    concernLabel: 'Mental Health & Emotional Wellbeing',
    keywords: [
      { term: 'anxiety', weight: 5 },
      { term: 'panic attack', weight: 5 },
      { term: 'depression', weight: 5 },
      { term: 'insomnia', weight: 4 },
      { term: 'cannot sleep', weight: 4 },
      { term: 'stress', weight: 3 },
      { term: 'mood', weight: 3 },
      { term: 'mental health', weight: 4 },
    ],
    urgentKeywords: ['self harm', 'suicidal', 'crisis'],
    actions: [
      'Practice slow paced breathing in a calm environment',
      'Your consultation and Health Passport details remain strictly confidential',
    ],
  },
  {
    specialization: 'Pediatrics',
    concernLabel: 'Pediatric / Child Health Concern',
    keywords: [
      { term: 'child', weight: 4 },
      { term: 'baby', weight: 5 },
      { term: 'infant', weight: 5 },
      { term: 'toddler', weight: 5 },
      { term: 'pediatric', weight: 5 },
      { term: 'my son', weight: 3 },
      { term: 'my daughter', weight: 3 },
      { term: 'vaccination', weight: 3 },
    ],
    urgentKeywords: ['infant fever', 'baby not breathing', 'child seizure'],
    actions: [
      'Note the child’s approximate weight, temperature, and hydration status',
      'Keep pediatric fever or immunization history handy',
    ],
  },
  {
    specialization: 'Gynecology',
    concernLabel: 'Gynecological & Maternal Health',
    keywords: [
      { term: 'pregnancy', weight: 5 },
      { term: 'pregnant', weight: 5 },
      { term: 'period', weight: 4 },
      { term: 'menstrual', weight: 5 },
      { term: 'pelvic pain', weight: 4 },
      { term: 'pcos', weight: 5 },
      { term: 'cramping', weight: 3 },
    ],
    urgentKeywords: ['heavy bleeding pregnancy', 'severe pelvic pain'],
    actions: [
      'Note the date of your last menstrual cycle or gestational week',
      'If experiencing severe bleeding during pregnancy, activate Emergency SOS',
    ],
  },
  {
    specialization: 'General Medicine',
    concernLabel: 'General / Primary Care Symptoms',
    keywords: [
      { term: 'fever', weight: 3 },
      { term: 'cold', weight: 3 },
      { term: 'flu', weight: 4 },
      { term: 'cough', weight: 2 },
      { term: 'fatigue', weight: 3 },
      { term: 'body ache', weight: 3 },
      { term: 'weakness', weight: 3 },
      { term: 'headache', weight: 2 },
      { term: 'checkup', weight: 3 },
      { term: 'infection', weight: 3 },
      { term: 'diabetes', weight: 3 },
    ],
    urgentKeywords: ['high fever', 'confusion', 'unconscious'],
    actions: [
      'Record your current body temperature and symptom duration',
      'Ensure current medications and allergies are listed in your Health Passport',
    ],
  },
];

export function analyzeConsultationText(rawText: string): ConsultationTriageResult {
  const normalized = rawText.toLowerCase().trim();
  if (!normalized) {
    return {
      identifiedConcern: 'General Medical Consultation',
      identifiedSpecialization: 'General Medicine',
      urgencyLevel: 'routine',
      confidence: 0.6,
      aiSummary: 'No specific symptoms detected; routed to General Medicine for initial assessment.',
      recommendedActions: [
        'Describe when symptoms started and any existing medications',
      ],
      engine: 'clinical-nlp',
    };
  }

  let bestRule = SPECIALTY_RULES[SPECIALTY_RULES.length - 1];
  let bestScore = 0;

  for (const rule of SPECIALTY_RULES) {
    let score = 0;
    for (const kw of rule.keywords) {
      if (normalized.includes(kw.term)) {
        score += kw.weight;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestRule = rule;
    }
  }

  const globalUrgentTerms = [
    'severe',
    'unbearable',
    'emergency',
    'fainting',
    'unconscious',
    'bleeding heavily',
    'chest pain',
    'difficulty breathing',
    'sudden',
  ];

  const hasSpecialtyUrgent = bestRule.urgentKeywords?.some((k) => normalized.includes(k)) ?? false;
  const hasGlobalUrgent = globalUrgentTerms.some((k) => normalized.includes(k));
  const priorityTerms = ['persistent', 'worsening', 'days', 'high fever', 'painful', 'dizzy'];
  const hasPriority = priorityTerms.some((k) => normalized.includes(k));

  let urgencyLevel: 'routine' | 'priority' | 'urgent' = 'routine';
  if (hasSpecialtyUrgent || (hasGlobalUrgent && bestScore >= 3)) {
    urgencyLevel = 'urgent';
  } else if (hasGlobalUrgent || hasPriority || bestScore >= 6) {
    urgencyLevel = 'priority';
  }

  const confidence = bestScore === 0
    ? 0.68
    : Number(Math.min(0.97, 0.72 + bestScore * 0.03).toFixed(2));

  const snippet = rawText.trim().length > 140
    ? `${rawText.trim().slice(0, 137)}...`
    : rawText.trim();

  return {
    identifiedConcern: bestRule.concernLabel,
    identifiedSpecialization: bestRule.specialization,
    urgencyLevel,
    confidence,
    aiSummary: `Symptom triage matched ${bestRule.specialization} (${bestRule.concernLabel}) at ${urgencyLevel} priority based on patient report: "${snippet}"`,
    recommendedActions: bestRule.actions,
    engine: 'clinical-nlp',
  };
}

interface EmergencyRule {
  category: string;
  specialty: string;
  severity: 'high' | 'critical';
  keywords: string[];
  guidance: string[];
}

const EMERGENCY_RULES: EmergencyRule[] = [
  {
    category: 'Cardiac Emergency',
    specialty: 'Cardiology',
    severity: 'critical',
    keywords: ['heart attack', 'chest pain', 'chest pressure', 'left arm', 'cardiac', 'palpitation', 'collapsed'],
    guidance: [
      'Sit or lie down in a comfortable half-upright position immediately.',
      'Loosen tight clothing and do not exert yourself.',
      'Call emergency ambulance (108 / 112) immediately if pain persists.',
    ],
  },
  {
    category: 'Respiratory Distress',
    specialty: 'Pulmonology',
    severity: 'critical',
    keywords: ['cannot breathe', 'choking', 'asthma attack', 'shortness of breath', 'suffocating', 'breathing', 'blue lips'],
    guidance: [
      'Sit upright leaning slightly forward to ease airway expansion.',
      'Use prescribed rescue inhaler if immediately accessible.',
      'Keep surroundings clear for emergency responders.',
    ],
  },
  {
    category: 'Neurological / Stroke',
    specialty: 'Neurology',
    severity: 'critical',
    keywords: ['stroke', 'seizure', 'convulsion', 'slurred speech', 'face droop', 'paralysis', 'unconscious', 'head injury'],
    guidance: [
      'Note the exact time symptoms began for medical responders.',
      'If seizing, clear nearby hard objects and turn person gently onto their side.',
      'Do not give food or water if consciousness or swallowing is impaired.',
    ],
  },
  {
    category: 'Trauma & Bleeding',
    specialty: 'Orthopedics',
    severity: 'critical',
    keywords: ['accident', 'bleeding', 'fracture', 'broken bone', 'cut', 'burn', 'crash', 'fall', 'wound'],
    guidance: [
      'Apply firm, continuous pressure on active bleeding with a clean cloth.',
      'Do not move the neck or spine if a fall or vehicular impact occurred.',
    ],
  },
  {
    category: 'Severe Allergic Reaction',
    specialty: 'Emergency Medicine',
    severity: 'critical',
    keywords: ['anaphylaxis', 'allergic', 'swollen tongue', 'swollen throat', 'bee sting', 'peanut'],
    guidance: [
      'Use an epinephrine auto-injector (EpiPen) immediately if prescribed.',
      'Lie flat with legs elevated unless breathing is difficult.',
    ],
  },
  {
    category: 'Pediatric Emergency',
    specialty: 'Pediatrics',
    severity: 'critical',
    keywords: ['baby', 'infant', 'child', 'toddler'],
    guidance: [
      'Keep the child calm and monitor responsiveness and breathing closely.',
      'Have the child’s approximate weight ready for the responding doctor.',
    ],
  },
  {
    category: 'Obstetric Emergency',
    specialty: 'Gynecology',
    severity: 'critical',
    keywords: ['pregnant', 'labor', 'pregnancy bleeding', 'contractions'],
    guidance: [
      'Lie on your left side and stay still while emergency help responds.',
      'Keep prenatal records and blood group ready.',
    ],
  },
];

export function classifyEmergencyText(rawText: string): EmergencyTriageResult {
  const normalized = rawText.toLowerCase().trim();
  for (const rule of EMERGENCY_RULES) {
    if (rule.keywords.some((kw) => normalized.includes(kw))) {
      return {
        emergencyCategory: rule.category,
        severity: rule.severity,
        recommendedSpecialty: rule.specialty,
        firstAidGuidance: rule.guidance,
        engine: 'clinical-nlp',
      };
    }
  }

  return {
    emergencyCategory: 'General Medical Emergency',
    severity: 'critical',
    recommendedSpecialty: 'Emergency Medicine',
    firstAidGuidance: [
      'Stay in a safe, accessible spot with your phone unlocked.',
      'If life-threatening symptoms occur, also dial local emergency services (108 / 112).',
    ],
    engine: 'clinical-nlp',
  };
}
