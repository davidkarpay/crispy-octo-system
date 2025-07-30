#!/usr/bin/env python3
"""
Dataset Preparation for SaulLM Criminal Defense Fine-tuning
Collects, cleans, and formats legal prompts and documents for training.
"""

import json
import jsonlines
import re
import pandas as pd
from pathlib import Path
from typing import List, Dict, Tuple, Optional
from dataclasses import dataclass
import argparse
from datasets import Dataset
import random
from sklearn.model_selection import train_test_split

@dataclass
class LegalSample:
    """Represents a legal training sample"""
    prompt: str
    response: str
    domain: str
    legal_type: str
    jurisdiction: str = "US"
    citations: List[str] = None
    quality_score: float = 1.0
    notes: str = ""

class CriminalDefenseDataset:
    """Dataset preparation for criminal defense legal training"""
    
    def __init__(self, config_path: Optional[str] = None):
        self.samples = []
        self.citation_pattern = re.compile(
            r'(\d+\s+U\.S\.\s+\d+|\d+\s+F\.\d+d\s+\d+|\d+\s+S\.Ct\.\s+\d+|\d+\s+F\.Supp\.\d*d*\s+\d+)'
        )
        
    def create_sample_data(self) -> List[LegalSample]:
        """Create sample criminal defense training data"""
        samples = []
        
        # Motion to Suppress samples
        samples.extend([
            LegalSample(
                prompt="Draft a motion to suppress evidence obtained during a warrantless search of a vehicle stopped for a traffic violation. The officer claims to have smelled marijuana.",
                response="""MOTION TO SUPPRESS EVIDENCE

TO THE HONORABLE COURT:

COMES NOW the Defendant, by and through undersigned counsel, and respectfully moves this Court to suppress all evidence obtained as a result of the warrantless search of Defendant's vehicle on [DATE], and in support thereof states:

I. FACTUAL BACKGROUND

On [DATE], Defendant was stopped for [TRAFFIC VIOLATION]. During the stop, Officer [NAME] claimed to detect the odor of marijuana emanating from the vehicle and conducted a warrantless search.

II. LEGAL ARGUMENT

A. The Search Violated the Fourth Amendment

The Fourth Amendment protects against unreasonable searches and seizures. Under United States v. Ross, 456 U.S. 798 (1982), while police may search a vehicle without a warrant if they have probable cause, the mere claim of detecting marijuana odor is insufficient without additional corroborating evidence.

B. Lack of Probable Cause

Under Illinois v. Caballes, 543 U.S. 405 (2005), an officer's subjective claim of detecting marijuana odor must be supported by objective evidence. Here, no corroborating evidence supports the officer's claim.

III. CONCLUSION

The search violated Defendant's Fourth Amendment rights. All evidence obtained must be suppressed under the exclusionary rule established in Mapp v. Ohio, 367 U.S. 643 (1961).

WHEREFORE, Defendant respectfully requests this Court grant this motion and suppress all evidence obtained from the unlawful search.""",
                domain="criminal_defense",
                legal_type="motion_to_suppress",
                citations=["456 U.S. 798", "543 U.S. 405", "367 U.S. 643"],
                quality_score=0.9,
                notes="Fourth Amendment vehicle search motion"
            ),
            
            LegalSample(
                prompt="Write a motion to suppress a confession obtained after the defendant was in custody for 8 hours without Miranda warnings.",
                response="""MOTION TO SUPPRESS STATEMENTS

I. INTRODUCTION

Defendant moves to suppress all statements made during custodial interrogation conducted without proper Miranda warnings, in violation of the Fifth Amendment.

II. STATEMENT OF FACTS

Defendant was arrested at 2:00 PM and held in custody. At 10:00 PM, after eight hours in custody, officers began interrogation without providing Miranda warnings. Defendant made incriminating statements during this interrogation.

III. ARGUMENT

A. Custodial Interrogation Requires Miranda Warnings

Under Miranda v. Arizona, 384 U.S. 436 (1966), suspects in custody must be informed of their constitutional rights before interrogation. The failure to provide these warnings renders any resulting statements inadmissible.

B. Defendant Was in Custody

Under the totality of circumstances test from Berkemer v. McCarty, 468 U.S. 420 (1984), Defendant was clearly in custody given:
- Eight-hour detention
- Formal arrest
- Confinement in police station

C. The Statements Were Product of Interrogation

The questioning constituted interrogation under Rhode Island v. Innis, 446 U.S. 291 (1980), as officers engaged in express questioning designed to elicit incriminating responses.

IV. CONCLUSION

The statements must be suppressed as fruit of the poisonous tree under Wong Sun v. United States, 371 U.S. 471 (1963).""",
                domain="criminal_defense",
                legal_type="motion_to_suppress",
                citations=["384 U.S. 436", "468 U.S. 420", "446 U.S. 291", "371 U.S. 471"],
                quality_score=0.95,
                notes="Miranda violation suppression motion"
            )
        ])
        
        # Entrapment Defense samples
        samples.extend([
            LegalSample(
                prompt="Prepare an entrapment defense for a defendant charged with drug trafficking who was persuaded by an undercover officer over several months to sell drugs.",
                response="""ENTRAPMENT DEFENSE MEMORANDUM

I. ELEMENTS OF ENTRAPMENT DEFENSE

Under the subjective test established in Sherman v. United States, 356 U.S. 369 (1958), entrapment occurs when:
1. Government inducement of the crime, AND
2. Lack of predisposition by defendant to commit the offense

II. GOVERNMENT INDUCEMENT

A. Prolonged Persuasion Campaign
The undercover officer engaged in persistent solicitation over several months, going beyond mere opportunity to commit crime. Under Jacobson v. United States, 503 U.S. 540 (1992), repeated attempts to induce criminal activity constitute impermissible government conduct.

B. Appeals to Sympathy and Financial Desperation
The officer exploited defendant's financial difficulties and family circumstances, creating inducement that overcame ordinary criminal intent.

III. LACK OF PREDISPOSITION

A. No Prior Criminal History
Defendant has no history of drug trafficking, demonstrating absence of predisposition to commit such offenses.

B. Initial Reluctance
Evidence shows defendant repeatedly declined the officer's proposals before eventually succumbing to persistent pressure and financial inducement.

IV. BURDEN OF PROOF

While defendant bears initial burden to show government inducement, the prosecution must prove predisposition beyond reasonable doubt under Mathews v. United States, 485 U.S. 58 (1988).

V. CONCLUSION

The evidence establishes both government inducement and lack of predisposition, warranting entrapment defense.""",
                domain="criminal_defense",
                legal_type="entrapment_defense",
                citations=["356 U.S. 369", "503 U.S. 540", "485 U.S. 58"],
                quality_score=0.9,
                notes="Drug trafficking entrapment defense"
            )
        ])
        
        # Bond Motion samples
        samples.extend([
            LegalSample(
                prompt="Draft a bond motion for a defendant charged with burglary who has strong community ties but one prior conviction.",
                response="""MOTION FOR REASONABLE BOND

I. INTRODUCTION

Defendant respectfully requests this Court set reasonable bond conditions that ensure appearance at trial while recognizing constitutional presumption of innocence.

II. BAIL CONSIDERATIONS UNDER 18 U.S.C. § 3142

A. Nature and Circumstances of Offense
The charged burglary is non-violent property offense without aggravating circumstances such as weapons or injury to persons.

B. Weight of Evidence
The prosecution's case relies primarily on circumstantial evidence, with no direct witness identification or physical evidence definitively linking defendant to the offense.

C. Defendant's History and Characteristics

1. Community Ties:
- Lifelong resident of [CITY]
- Employed at [EMPLOYER] for three years
- Primary caretaker for elderly mother
- Active member of [CHURCH/ORGANIZATION]

2. Criminal History:
- Single prior conviction from 2018 for misdemeanor theft
- Successfully completed probation without violations
- No failures to appear in court proceedings

D. Flight Risk Assessment
Under United States v. Salerno, 481 U.S. 739 (1987), defendant's substantial community ties and employment significantly mitigate flight risk.

III. PROPOSED CONDITIONS

Defendant proposes reasonable conditions including:
- Third-party custody with mother
- Employment continuation requirement
- Weekly check-in with pretrial services
- Surrender of passport

IV. CONCLUSION

The factors under § 3142 support reasonable bond with appropriate conditions rather than detention.""",
                domain="criminal_defense",
                legal_type="bond_motion",
                citations=["481 U.S. 739"],
                quality_score=0.85,
                notes="Non-violent offense bond motion"
            )
        ])
        
        return samples
    
    def extract_citations(self, text: str) -> List[str]:
        """Extract legal citations from text"""
        return self.citation_pattern.findall(text)
    
    def validate_sample(self, sample: LegalSample) -> bool:
        """Validate legal sample quality"""
        if len(sample.prompt) < 20 or len(sample.response) < 100:
            return False
        
        # Check for basic legal structure
        if sample.legal_type in ["motion_to_suppress", "bond_motion"]:
            required_elements = ["MOTION", "COURT", "CONCLUSION"]
            if not any(element in sample.response.upper() for element in required_elements):
                return False
        
        # Validate citations if present
        if sample.citations:
            for citation in sample.citations:
                if not self.citation_pattern.match(citation):
                    return False
        
        return True
    
    def create_preference_pairs(self, samples: List[LegalSample]) -> List[Dict]:
        """Create preference pairs for reward model training"""
        pairs = []
        
        # Group samples by prompt type
        by_type = {}
        for sample in samples:
            key = f"{sample.legal_type}_{hash(sample.prompt[:50]) % 1000}"
            if key not in by_type:
                by_type[key] = []
            by_type[key].append(sample)
        
        # Create pairs within same type
        for sample_group in by_type.values():
            if len(sample_group) >= 2:
                # Sort by quality score
                sorted_samples = sorted(sample_group, key=lambda x: x.quality_score, reverse=True)
                
                for i in range(len(sorted_samples) - 1):
                    chosen = sorted_samples[i]
                    rejected = sorted_samples[i + 1]
                    
                    pairs.append({
                        "prompt": chosen.prompt,
                        "chosen": chosen.response,
                        "rejected": rejected.response,
                        "domain": chosen.domain,
                        "legal_type": chosen.legal_type
                    })
        
        return pairs
    
    def prepare_datasets(self, output_dir: str, test_size: float = 0.2, val_size: float = 0.1):
        """Prepare train/validation/test splits"""
        samples = self.create_sample_data()
        
        # Validate samples
        valid_samples = [s for s in samples if self.validate_sample(s)]
        print(f"Created {len(valid_samples)} valid samples from {len(samples)} total")
        
        # Convert to dictionaries
        data = []
        for sample in valid_samples:
            data.append({
                "prompt": sample.prompt,
                "response": sample.response,
                "domain": sample.domain,
                "legal_type": sample.legal_type,
                "jurisdiction": sample.jurisdiction,
                "citations": sample.citations or [],
                "quality_score": sample.quality_score,
                "notes": sample.notes
            })
        
        # Split data
        train_data, test_data = train_test_split(data, test_size=test_size, random_state=42)
        train_data, val_data = train_test_split(train_data, test_size=val_size, random_state=42)
        
        # Save datasets
        output_path = Path(output_dir)
        output_path.mkdir(parents=True, exist_ok=True)
        
        with jsonlines.open(output_path / "criminal_defense_train.jsonl", "w") as f:
            f.write_all(train_data)
        
        with jsonlines.open(output_path / "criminal_defense_val.jsonl", "w") as f:
            f.write_all(val_data)
        
        with jsonlines.open(output_path / "criminal_defense_test.jsonl", "w") as f:
            f.write_all(test_data)
        
        # Create preference pairs for reward model
        preference_pairs = self.create_preference_pairs(valid_samples)
        pair_train, pair_val = train_test_split(preference_pairs, test_size=0.2, random_state=42)
        
        with jsonlines.open(output_path / "reward_pairs_train.jsonl", "w") as f:
            f.write_all(pair_train)
        
        with jsonlines.open(output_path / "reward_pairs_val.jsonl", "w") as f:
            f.write_all(pair_val)
        
        print(f"Saved datasets to {output_path}")
        print(f"Train: {len(train_data)}, Val: {len(val_data)}, Test: {len(test_data)}")
        print(f"Reward pairs - Train: {len(pair_train)}, Val: {len(pair_val)}")
        
        return {
            "train": train_data,
            "validation": val_data,
            "test": test_data,
            "reward_train": pair_train,
            "reward_val": pair_val
        }

def main():
    parser = argparse.ArgumentParser(description="Prepare criminal defense legal dataset")
    parser.add_argument("--output_dir", type=str, default="./data", 
                       help="Output directory for datasets")
    parser.add_argument("--test_size", type=float, default=0.2,
                       help="Test set size ratio")
    parser.add_argument("--val_size", type=float, default=0.1,
                       help="Validation set size ratio")
    
    args = parser.parse_args()
    
    dataset = CriminalDefenseDataset()
    dataset.prepare_datasets(args.output_dir, args.test_size, args.val_size)

if __name__ == "__main__":
    main()