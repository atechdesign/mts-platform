/**
 * Utility to print a specific DOM element by its ID.
 * This opens a new temporary window, copies the content and styles, and triggers print.
 */
export const handlePrintByElementId = (
  elementId: string,
  title: string = "Document",
) => {
  const element = document.getElementById(elementId);
  if (!element) {
    console.error(`Element with ID "${elementId}" not found.`);
    return;
  }

  // Create a new window
  const printWindow = window.open("", "_blank", "width=800,height=900");
  if (!printWindow) {
    alert("Please allow popups to print the document.");
    return;
  }

  // Get all stylesheets from the current document
  let stylesHtml = "";
  for (const styleSheet of Array.from(document.styleSheets)) {
    try {
      if (styleSheet.href) {
        stylesHtml += `<link rel="stylesheet" href="${styleSheet.href}">`;
      } else {
        const rules = styleSheet.cssRules;
        stylesHtml += "<style>";
        for (const rule of Array.from(rules)) {
          stylesHtml += rule.cssText;
        }
        stylesHtml += "</style>";
      }
    } catch (e) {
      // Cross-origin stylesheets might throw an error
      console.warn("Could not load stylesheet rules:", e);
      if (styleSheet.href) {
        stylesHtml += `<link rel="stylesheet" href="${styleSheet.href}">`;
      }
    }
  }

  // Build the print document
  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>${title}</title>
        ${stylesHtml}
        <style>
          @media print {
            body, html { 
              background: white !important; 
              margin: 0 !important; 
              padding: 0 !important; 
              display: block !important;
            }
            @page { 
              margin: 10mm 10mm 15mm 10mm;
              @bottom-right {
                content: counter(page) " / " counter(pages);
                font-family: inherit;
                font-size: 10px;
              }
            }
            @page:first {
              @bottom-right {
                content: none;
              }
            }
            .print-content {
              margin: 0 !important;
              padding: 0 !important;
              max-width: none !important;
              width: 100% !important;
            }
            .print-content, .print-content * {
              visibility: visible !important;
            }
            * {
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
          }
          body { 
            padding: 0px; 
            margin: 0;
            display: block; 
            background-color: #f3f4f6;
          }
           /* Ensure the content fits A4 if possible */
          .print-content {
            background: white;
            width: 100%;
            max-width: 800px;
            margin: 0 auto;
          }
        </style>
      </head>
      <body>
        <div class="print-content">
          ${element.outerHTML}
        </div>
        <script>
          window.onload = () => {
            setTimeout(() => {
              window.print();
              window.close();
            }, 500);
          };
        </script>
      </body>
    </html>
  `);

  printWindow.document.close();
};
