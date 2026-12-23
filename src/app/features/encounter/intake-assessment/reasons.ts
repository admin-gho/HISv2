export const REASON_GROUPS: { group: string; items: string[] }[] = [
  { group: 'General', items: ['Fever', 'Fatigue / weakness', 'Weight loss', 'Loss of appetite', 'Body pain', 'Dizziness', 'Fainting'] },
  { group: 'Head / ENT', items: ['Headache', 'Sore throat', 'Ear pain', 'Nasal congestion / cold', 'Eye redness / pain', 'Toothache'] },
  { group: 'Chest / Breathing', items: ['Cough', 'Shortness of breath', 'Wheezing', 'Chest pain', 'Palpitations'] },
  { group: 'Stomach', items: ['Abdominal pain', 'Nausea / vomiting', 'Diarrhoea', 'Constipation', 'Acidity / heartburn', 'Blood in stool'] },
  { group: 'Urinary', items: ['Burning urination', 'Frequent urination', 'Blood in urine'] },
  { group: 'Bones / Joints', items: ['Back pain', 'Joint pain', 'Neck pain', 'Swelling', 'Injury / fall', 'Sprain'] },
  { group: 'Skin', items: ['Rash', 'Itching', 'Wound / cut', 'Boil / abscess', 'Burn'] },
  { group: "Women's health", items: ['Menstrual problem', 'Pregnancy check', 'White discharge'] },
  { group: 'Mental health', items: ['Anxiety', 'Low mood', 'Sleep problem'] },
  { group: 'Chronic care', items: ['BP check', 'Sugar check', 'Thyroid follow-up', 'Asthma follow-up', 'Heart follow-up'] },
  { group: 'Routine / Admin', items: ['Medication refill', 'Lab results review', 'Annual check-up', 'Vaccination', 'Medical certificate', 'Pre-op clearance', 'Dressing change', 'Suture removal'] },
];

/** Quick-pick chips: the most common ones. */
export const REASON_QUICK = ['Fever', 'Cough', 'Body pain', 'Headache', 'Abdominal pain', 'BP check', 'Sugar check', 'Medication refill', 'Lab results review'];