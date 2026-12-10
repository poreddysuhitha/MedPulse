import { describe, expect, it } from 'vitest';
import { analyzeConsultationText, classifyEmergencyText } from '../../shared/clinicalTriage';

describe('Clinical AI Triage Engine', () => {
  it('routes cardiac chest symptoms to Cardiology with urgent priority', () => {
    const result = analyzeConsultationText(
      'I am having severe chest pain and palpitations with left arm pain'
    );
    expect(result.identifiedSpecialization).toBe('Cardiology');
    expect(result.urgencyLevel).toBe('urgent');
    expect(result.confidence).toBeGreaterThan(0.75);
  });

  it('routes skin rash and itching to Dermatology', () => {
    const result = analyzeConsultationText(
      'I developed an itchy skin rash and hives on my arms yesterday'
    );
    expect(result.identifiedSpecialization).toBe('Dermatology');
  });

  it('routes child fever symptoms to Pediatrics', () => {
    const result = analyzeConsultationText(
      'My toddler baby has had a fever and cough since last night'
    );
    expect(result.identifiedSpecialization).toBe('Pediatrics');
  });

  it('falls back cleanly to General Medicine on vague input', () => {
    const result = analyzeConsultationText('feeling tired and mild weakness');
    expect(result.identifiedSpecialization).toBe('General Medicine');
    expect(result.urgencyLevel).toBe('routine');
  });

  it('classifies emergency descriptions into structured categories', () => {
    expect(classifyEmergencyText('sudden chest pain and heart attack signs').emergencyCategory).toBe(
      'Cardiac Emergency'
    );
    expect(classifyEmergencyText('cannot breathe severe asthma attack').emergencyCategory).toBe(
      'Respiratory Distress'
    );
    expect(classifyEmergencyText('road accident with heavy bleeding').emergencyCategory).toBe(
      'Trauma & Bleeding'
    );
  });
});
