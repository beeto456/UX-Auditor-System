<div align="center">
  <img width="800" alt="Inclusive Language & Accessibility Auditor Screenshot" src="https://merlinsfolio.wordpress.com/wp-content/uploads/2026/04/ux-auditor-1.jpg" />
</div>

# Inclusive Language & Accessibility Auditor

**[🚀 Try out the Live App Here](https://inclusive-language-accessibility-auditor-ux-audit-191253016115.asia-southeast1.run.app/)**  
**[📋 Share Your Feedback (User Research Survey)](https://docs.google.com/forms/d/e/1FAIpQLSfaO6PdLvXJAFL9GjAt5w4vqTxncZlpLW3mKulCLRDZZLNfnA/viewform)**

## Overview
The Inclusive Language & Accessibility Auditor is an AI-powered web tool designed to help designers and product teams identify accessibility gaps and non-inclusive language in digital interfaces. By lowering the barrier to thorough accessibility reviews, this tool helps teams establish clear, measurable metrics for design remediation.

## Key Features
*   **Multi-Source Auditing:** Analyze live URLs for structural review or upload screenshots of UI designs for pixel-level visual auditing.
*   **Neurodiversity Scan:** Specifically identifies cognitive barriers such as metaphors, idioms, and complex navigation patterns.
*   **WCAG & POUR Analysis:** Evaluates digital content based on the four guiding principles of accessibility: Perceivable, Operable, Understandable, and Robust.
*   **Plain English Transformation:** Automatically suggests literal, accessible alternatives for journalistic metaphors and technical jargon.
*   **Visual Analytics:** Features interactive charts—including Radar, Bar, and Health Bars—to communicate audit metrics and severity levels at a glance.
*   **Multi-Format Export:**
    *   **PDF Report:** High-fidelity document with embedded charts and rich text formatting.
    *   **DOCX Report:** Microsoft Word compatible document featuring structured tables and images.
    *   **Markdown:** Clean text format optimized for developers and technical documentation.

## Technical Foundation
*   **Framework:** Built with React/TSX.
*   **AI Engine:** Powered by Gemini via Google AI Studio.
*   **Methodology:** Incorporates Heuristic Evaluation and inclusive facilitation principles.

## Limitations
*   **Non-Deterministic Output:** As the underlying AI is non-deterministic, report scores and specific content suggestions may differ between generations.
*   **Review Requirement:** AI-generated audits should be treated as a starting point for expert remediation rather than a final legal compliance check.

---

## Run Locally
1. Install dependencies:
   ```bash
   npm install
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`
