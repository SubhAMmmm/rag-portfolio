import React from "react";
export default function Extras() {
  return (
    <section className="section" data-component="Extras">
      <div className="wrap duo">
        <div>
          <h3>Side projects</h3>
          <div className="item"><h4>GitOps CI/CD pipeline on AWS</h4><p>Kubernetes releases where the cluster reconciles itself from Git, with no manual kubectl steps. Jenkins handles CI, Argo CD handles delivery, across segregated namespaces.</p><div className="meta">Jenkins, Argo CD, Docker, Kubernetes</div></div>
          <div className="item"><h4>Lead conversion prediction</h4><p>A logistic regression model that scores how likely a lead is to convert, with preprocessing and feature selection, evaluated on precision, recall, and ROC-AUC.</p><div className="meta">Python, machine learning</div></div>
          <div className="item"><h4>This portfolio</h4><p>A React app with a real RAG pipeline, a FastAPI backend with hybrid search, Docker images, and a GitHub Actions pipeline. Press X to see how it’s built.</p><div className="meta">React, Vite, FastAPI, Docker</div></div>
        </div>
        <div>
          <h3>Education & certifications</h3>
          <div className="item"><h4>B.Tech, Computer Science and Engineering</h4><p>Siksha ’O’ Anusandhan University, 2020 to 2024</p><div className="meta">CGPA 8.54 / 10</div></div>
          <div className="item"><h4>Microsoft Certified: Fabric Data Engineer Associate</h4></div>
          <div className="item"><h4>Machine Learning, NPTEL (IIT Kharagpur)</h4></div>
          <div className="item"><h4>Artificial Intelligence and Machine Learning, upGrad</h4></div>
          <div className="item"><h4>Certification in DevOps (internal)</h4></div>
        </div>
      </div>
    </section>
  );
}
