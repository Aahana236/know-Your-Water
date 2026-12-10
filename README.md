# Know Your Water 💧

### A Web-Based Platform for Groundwater Quality Assessment and Heavy Metal Pollution Analysis

## Overview

Know Your Water is a web-based platform developed to facilitate groundwater quality assessment, heavy metal pollution analysis, and awareness regarding water safety. The platform integrates data processing, water quality indexing, geospatial visualization, and analytical tools to support the interpretation of groundwater quality across different locations.

The project aims to make groundwater quality information more accessible and understandable through interactive visualizations and data-driven assessment.

## Key Features

- **Groundwater Quality Assessment:** Analysis of groundwater samples based on measured heavy metal concentrations.
- **Heavy Metal Pollution Analysis:** Calculation and interpretation of water pollution indices.
- **Researcher Portal:** Upload and process groundwater datasets in CSV format.
- **Public Portal:** Access processed groundwater station data and corresponding quality assessments.
- **Geospatial Visualization:** Interactive mapping and spatial representation of groundwater quality using IDW interpolation.
- **Multiple Standards:** Support for BIS and WHO-based assessment.
- **Data Processing:** CSV column normalization, data cleaning, validation, and station-level processing.

## Technology Stack

- **Frontend:** React, TypeScript, Vite
- **Backend:** Node.js, Express
- **Database / Data Storage:** JSON-based persistent storage
- **Geospatial Visualization:** React-Leaflet
- **Data Analysis:** Python, Jupyter Notebook
- **Additional Tools:** jsPDF

## Data Source

The groundwater quality data used in this project were obtained from the Central Ground Water Board (CGWB), Government of India.

**Source:** Ground Water Quality in Shallow Aquifers of NCT of Delhi (2023).

**Sampling period:** May 2022.

The processed station-level observations are maintained in `data/waterStore.json`.

## Research Methodology

The project involves processing groundwater quality measurements, evaluating heavy metal concentrations against relevant standards, calculating pollution indices, and presenting the resulting assessments through interactive visualizations.

The HMPI calculation methodology and supporting analytical notebook are documented separately in the `research/` directory.

## Project Structure

```text
Know-Your-Water/
│
├── public/
├── src/
│   ├── components/
│   ├── core/
│   ├── data/
│   ├── server/
│   └── types/
│
├── data/
│   └── waterStore.json
│
├── research/
│   └── HMPI_Calculation.ipynb
│
├── server.ts
├── package.json
├── vite.config.ts
├── .gitignore
└── README.md
```

## Installation and Execution

### Prerequisites
- Node.js
- npm

### Setup

1. Clone the repository:

```bash
git clone YOUR_REPOSITORY_URL
```

2. Navigate to the project directory:

```bash
cd Know-Your-Water
```

3. Install dependencies:

```bash
npm install
```

4. Configure the required environment variables in `.env.local` using the provided `.env.example` template.

5. Start the development server:

```bash
npm run dev
```

Refer to the project configuration for any additional backend setup requirements.

## Repository Contents

This repository contains the source code of the Know Your Water platform, processed groundwater station data, and research materials documenting the pollution index calculations.

## Research and Academic Context

This project was developed as an academic research initiative at Bharati Vidyapeeth's College of Engineering, New Delhi.

## Acknowledgement

We acknowledge the Central Ground Water Board (CGWB), Government of India, for providing the groundwater quality data used in this study.

---

**Know Your Water | Groundwater Quality Assessment and Awareness**
