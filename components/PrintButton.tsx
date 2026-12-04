'use client';

// The print stylesheet turns the page black-on-white; "Save as PDF" in the print dialog gives the PDF.
export default function PrintButton() {
  return (
    <button type="button" className="btn" onClick={() => window.print()}>
      ⤓ Download PDF
    </button>
  );
}
