#!/usr/bin/env python3
"""
Batch Research Ingestion Script for 2d Chair Legal AI
Convenient script to run research document processing pipeline.
"""

import os
import sys
import json
from pathlib import Path
from datetime import datetime

# Add ai-backend to path
ai_backend_path = Path(__file__).parent.parent / 'ai-backend'
sys.path.insert(0, str(ai_backend_path))

from src.ingestion.research_processor import ResearchDocumentProcessor


def run_discovery():
    """Discover and display research categories"""
    print("🔍 Discovering research categories...")
    processor = ResearchDocumentProcessor()
    categories = processor.discover_research_categories()
    
    print(f"\n📊 Found {len(categories)} research categories:")
    print("=" * 60)
    
    total_docs = 0
    for cat in categories:
        print(f"Priority {cat.priority}: {cat.name}")
        print(f"  📁 Path: {cat.path}")
        print(f"  📄 Documents: {cat.document_count}")
        print(f"  🎯 Collection: {processor.CATEGORY_CONFIG.get(cat.name, {}).get('collection', 'general')}")
        total_docs += cat.document_count
        print()
    
    print(f"📈 Total documents found: {total_docs}")
    return categories


def run_extraction_sample(limit_per_category=5):
    """Run sample extraction to test processing"""
    print(f"🧪 Running sample extraction ({limit_per_category} docs per category)...")
    
    processor = ResearchDocumentProcessor()
    categories = processor.discover_research_categories()
    
    # Test with high-priority categories first
    test_categories = categories[:3]  # Top 3 priority categories
    
    results = processor.extract_and_categorize(test_categories, limit_per_category)
    
    print(f"\n📊 Sample Extraction Results:")
    print("=" * 60)
    print(f"Total extracted: {results['total_extracted']}")
    print(f"Categories processed: {len(results['categories'])}")
    
    for cat_name, cat_results in results['categories'].items():
        print(f"\n📁 {cat_name}:")
        print(f"  ✅ Extracted: {cat_results['extracted_count']}")
        print(f"  ❌ Errors: {cat_results['error_count']}")
        
        if cat_results['documents']:
            sample_doc = cat_results['documents'][0]
            print(f"  📄 Sample: {sample_doc['filename']}")
            print(f"  📋 Type: {sample_doc['doc_type']}")
            print(f"  📏 Content length: {len(sample_doc['content'])} chars")
    
    return results


def run_full_ingestion(dry_run=True):
    """Run full systematic ingestion pipeline"""
    print(f"🚀 Starting full ingestion pipeline (dry_run={dry_run})...")
    
    processor = ResearchDocumentProcessor()
    
    # Set up pipeline
    pipeline_config = processor.setup_batch_processing_pipeline()
    print(f"⚙️ Pipeline configured for {len(pipeline_config['processing_order'])} categories")
    
    # Begin ingestion
    results = processor.begin_systematic_ingestion(pipeline_config, dry_run=dry_run)
    
    print(f"\n📊 Ingestion Results:")
    print("=" * 60)
    print(f"Categories completed: {results['categories_completed']}")
    print(f"Documents processed: {results['documents_ingested']}")
    print(f"Errors encountered: {len(results['errors'])}")
    
    if results['errors']:
        print(f"\n❌ Errors:")
        for error in results['errors'][:5]:  # Show first 5 errors
            print(f"  - {error}")
        if len(results['errors']) > 5:
            print(f"  ... and {len(results['errors']) - 5} more")
    
    print(f"\n📋 Processing Log:")
    for log_entry in results['processing_log']:
        print(f"  ✅ {log_entry['category']}: {log_entry['documents_found']} documents")
    
    return results


def run_priority_categories_first():
    """Process only the highest priority categories first"""
    print("🎯 Processing highest priority categories first...")
    
    processor = ResearchDocumentProcessor()
    categories = processor.discover_research_categories()
    
    # Process top 3 priority categories
    priority_categories = categories[:3]
    
    print(f"Processing {len(priority_categories)} priority categories:")
    for cat in priority_categories:
        print(f"  Priority {cat.priority}: {cat.name} ({cat.document_count} docs)")
    
    # Extract and ingest
    extraction_results = processor.extract_and_categorize(
        priority_categories, 
        limit_per_category=20  # Process up to 20 docs per category
    )
    
    print(f"\n📊 Priority Categories Results:")
    print(f"Total extracted: {extraction_results['total_extracted']}")
    
    # Begin ingestion for priority categories only
    pipeline_config = processor.setup_batch_processing_pipeline()
    pipeline_config['processing_order'] = [cat.name for cat in priority_categories]
    
    ingestion_results = processor.begin_systematic_ingestion(
        pipeline_config, 
        dry_run=False  # Actually ingest
    )
    
    print(f"Documents ingested: {ingestion_results['documents_ingested']}")
    return ingestion_results


def main():
    """Main script entry point"""
    import argparse
    
    parser = argparse.ArgumentParser(description="2d Chair Research Ingestion Pipeline")
    parser.add_argument("--discover", action="store_true", help="Discover research categories")
    parser.add_argument("--sample", action="store_true", help="Run sample extraction")
    parser.add_argument("--priority", action="store_true", help="Process priority categories first")
    parser.add_argument("--full", action="store_true", help="Run full ingestion pipeline")
    parser.add_argument("--dry-run", action="store_true", help="Perform dry run (no actual ingestion)")
    parser.add_argument("--limit", type=int, default=5, help="Limit documents per category")
    
    args = parser.parse_args()
    
    print("🏛️ 2d Chair Legal Research Ingestion Pipeline")
    print("=" * 60)
    print(f"Started at: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print()
    
    try:
        if args.discover:
            run_discovery()
        
        elif args.sample:
            run_extraction_sample(args.limit)
        
        elif args.priority:
            run_priority_categories_first()
        
        elif args.full:
            run_full_ingestion(dry_run=args.dry_run)
        
        else:
            print("📋 Available commands:")
            print("  --discover     Discover and categorize research folders")
            print("  --sample       Run sample extraction (test processing)")
            print("  --priority     Process highest priority categories first") 
            print("  --full         Run complete ingestion pipeline")
            print("  --dry-run      Preview what would be processed")
            print()
            print("💡 Recommended workflow:")
            print("  1. python scripts/research_ingestion.py --discover")
            print("  2. python scripts/research_ingestion.py --sample")
            print("  3. python scripts/research_ingestion.py --priority")
            print("  4. python scripts/research_ingestion.py --full")
    
    except Exception as e:
        print(f"❌ Error: {str(e)}")
        return 1
    
    print(f"\n✅ Completed at: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    return 0


if __name__ == "__main__":
    sys.exit(main())