
import React, { useRef } from 'react';
import * as XLSX from 'xlsx';
import { Upload, FileSpreadsheet } from 'lucide-react';
import { useDialog } from '../context/DialogContext';

interface ExcelImportProps {
  onImport: (data: any[]) => void;
  label?: string;
  templateHeaders?: string[]; // Para mostrar ao usuário o que é esperado e gerar o modelo
  fileName?: string; // Nome do arquivo modelo
}

const ExcelImport: React.FC<ExcelImportProps> = ({ 
  onImport, 
  label = "Importar Excel", 
  templateHeaders,
  fileName = "modelo_importacao.xlsx"
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { alert } = useDialog();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const worksheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[worksheetName];
      const jsonData = XLSX.utils.sheet_to_json(worksheet);

      if (jsonData.length === 0) {
        await alert({ title: "Arquivo Vazio", message: "Não foram encontrados dados na planilha.", type: "warning" });
        return;
      }

      onImport(jsonData);
      
      // Limpa o input para permitir selecionar o mesmo arquivo novamente se necessário
      if (fileInputRef.current) fileInputRef.current.value = '';
      
    } catch (error) {
      console.error(error);
      await alert({ title: "Erro na Leitura", message: "Falha ao processar o arquivo. Verifique se é um Excel (.xlsx) ou CSV válido.", type: "danger" });
    }
  };

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  const handleDownloadTemplate = () => {
    if (!templateHeaders || templateHeaders.length === 0) return;

    // Cria um workbook novo
    const wb = XLSX.utils.book_new();
    // Cria os dados apenas com o cabeçalho
    const wsData = [templateHeaders];
    // Cria a worksheet
    const ws = XLSX.utils.aoa_to_sheet(wsData);
    
    // Ajusta largura das colunas para ficar bonito
    const wscols = templateHeaders.map(() => ({ wch: 20 }));
    ws['!cols'] = wscols;

    // Adiciona ao workbook
    XLSX.utils.book_append_sheet(wb, ws, "Modelo");
    
    // Baixa o arquivo
    XLSX.writeFile(wb, fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`);
  };

  return (
    <div className="flex items-center gap-2">
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleFileChange} 
        accept=".xlsx, .xls, .csv" 
        className="hidden" 
      />
      
      {templateHeaders && templateHeaders.length > 0 && (
        <button
          onClick={handleDownloadTemplate}
          className="p-2.5 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-all border border-gray-200 dark:border-gray-600"
          title="Baixar Planilha Modelo"
        >
          <FileSpreadsheet className="w-4 h-4" />
        </button>
      )}

      <button 
        onClick={handleClick}
        className="flex items-center justify-center bg-green-600 text-white px-4 py-2.5 rounded-lg hover:bg-green-700 text-sm font-bold shadow-lg shadow-green-500/20 transition-all active:scale-95"
        title={templateHeaders ? `Colunas esperadas: ${templateHeaders.join(', ')}` : 'Importar dados'}
      >
        <Upload className="w-4 h-4 mr-2" /> {label}
      </button>
    </div>
  );
};

export default ExcelImport;
