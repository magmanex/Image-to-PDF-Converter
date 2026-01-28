"use client";

import React, { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Download, Image as ImageIcon, Loader2, X, Upload, FileImage, FileText, RotateCw, Settings, ArrowUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Separator } from "@/components/ui/separator";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { toast } from "sonner";
import jsPDF from "jspdf";

interface ImageFile {
  id: string;
  file: File;
  preview: string;
  rotation?: number;
}

type PageSize = "a4" | "letter" | "legal";
type PageOrientation = "portrait" | "landscape";

function SortableImage({ image, onRemove, onRotate }: { 
  image: ImageFile; 
  onRemove: (id: string) => void;
  onRotate: (id: string) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
  } = useSortable({ id: image.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="relative group"
    >
      <Card className="overflow-hidden border-2 hover:border-primary transition-colors cursor-move">
        <div className="aspect-[210/297] relative bg-muted">
          <img
            src={image.preview}
            alt={image.file.name}
            className="w-full h-full object-contain transition-transform"
            style={{ transform: `rotate(${image.rotation || 0}deg)` }}
            {...attributes}
            {...listeners}
          />
          <Button
            variant="destructive"
            size="icon"
            className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity h-8 w-8"
            onClick={(e) => {
              e.stopPropagation();
              onRemove(image.id);
            }}
          >
            <X className="h-4 w-4" />
          </Button>
          <Button
            variant="secondary"
            size="icon"
            className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity h-8 w-8"
            onClick={(e) => {
              e.stopPropagation();
              onRotate(image.id);
            }}
          >
            <RotateCw className="h-4 w-4" />
          </Button>
        </div>
        <div className="p-3">
          <p className="text-sm font-medium truncate" title={image.file.name}>
            {image.file.name}
          </p>
          <p className="text-xs text-muted-foreground">
            {(image.file.size / 1024).toFixed(1)} KB
          </p>
        </div>
      </Card>
    </div>
  );
}

export default function Home() {
  const [images, setImages] = useState<ImageFile[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [fileName, setFileName] = useState("");
  
  // PDF Settings
  const [pageSize, setPageSize] = useState<PageSize>("a4");
  const [orientation, setOrientation] = useState<PageOrientation>("portrait");
  const [quality, setQuality] = useState([95]);
  const [margin, setMargin] = useState([0]);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const validFiles = acceptedFiles.filter(file =>
      file.type.startsWith("image/")
    );

    if (validFiles.length !== acceptedFiles.length) {
      toast.error("Some files were not images and were skipped.");
    }

    const newImages: ImageFile[] = validFiles.map(file => ({
      id: Math.random().toString(36).substr(2, 9),
      file,
      preview: URL.createObjectURL(file),
      rotation: 0,
    }));

    setImages(prev => [...prev, ...newImages]);
    
    if (validFiles.length > 0) {
      toast.success(`${validFiles.length} image(s) added successfully.`);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "image/*": [".jpg", ".jpeg", ".png", ".gif", ".webp"],
    },
    multiple: true,
  });

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setImages((items) => {
        const oldIndex = items.findIndex((item) => item.id === active.id);
        const newIndex = items.findIndex((item) => item.id === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  const removeImage = (id: string) => {
    setImages(prev => {
      const image = prev.find(img => img.id === id);
      if (image) {
        URL.revokeObjectURL(image.preview);
      }
      return prev.filter(img => img.id !== id);
    });
    toast.info("Image removed from list.");
  };

  const rotateImage = (id: string) => {
    setImages(prev => prev.map(img => 
      img.id === id 
        ? { ...img, rotation: ((img.rotation || 0) + 90) % 360 }
        : img
    ));
  };

  const autoSortImages = () => {
    if (images.length < 2) {
      toast.info("Need at least 2 images to sort.");
      return;
    }

    const sortedImages = [...images].sort((a, b) => 
      a.file.name.localeCompare(b.file.name, undefined, { 
        numeric: true,
        sensitivity: 'base'
      })
    );

    setImages(sortedImages);
    toast.success("Images sorted by filename automatically.");
  };

  const getPageDimensions = () => {
    const sizes = {
      a4: { width: 210, height: 297 },
      letter: { width: 216, height: 279 },
      legal: { width: 216, height: 356 },
    };

    const size = sizes[pageSize];
    
    if (orientation === "landscape") {
      return { width: size.height, height: size.width };
    }
    return size;
  };

  const generatePDF = async () => {
    if (images.length === 0) {
      toast.error("Please add at least one image.");
      return;
    }

    setIsGenerating(true);

    try {
      const { width: pageWidth, height: pageHeight } = getPageDimensions();
      const marginValue = margin[0];
      
      // jsPDF expects format and orientation separately
      const pdf = new jsPDF({
        orientation,
        unit: "mm",
        format: pageSize,
      });

      for (let i = 0; i < images.length; i++) {
        if (i > 0) {
          pdf.addPage();
        }

        const image = images[i];
        const imgData = await loadImage(image.preview, image.rotation || 0);

        const availableWidth = pageWidth - (2 * marginValue);
        const availableHeight = pageHeight - (2 * marginValue);

        const imgRatio = imgData.width / imgData.height;
        const pageRatio = availableWidth / availableHeight;

        let finalWidth, finalHeight, x, y;

        if (imgRatio > pageRatio) {
          finalWidth = availableWidth;
          finalHeight = availableWidth / imgRatio;
        } else {
          finalHeight = availableHeight;
          finalWidth = availableHeight * imgRatio;
        }

        x = marginValue + (availableWidth - finalWidth) / 2;
        y = marginValue + (availableHeight - finalHeight) / 2;

        pdf.addImage(imgData.dataUrl, "JPEG", x, y, finalWidth, finalHeight);
      }

      const outputFileName = fileName.trim() || "image2pdf";
      pdf.save(`${outputFileName}.pdf`);
      toast.success("PDF generated and downloaded successfully!");
    } catch (error) {
      console.error("Error generating PDF:", error);
      toast.error("Failed to generate PDF. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  const loadImage = (src: string, rotation: number): Promise<{ dataUrl: string; width: number; height: number }> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        
        // Swap dimensions if rotated 90 or 270 degrees
        const isRotated = rotation === 90 || rotation === 270;
        canvas.width = isRotated ? img.height : img.width;
        canvas.height = isRotated ? img.width : img.height;
        
        const ctx = canvas.getContext("2d");
        if (ctx) {
          // Rotate canvas context
          ctx.translate(canvas.width / 2, canvas.height / 2);
          ctx.rotate((rotation * Math.PI) / 180);
          ctx.drawImage(img, -img.width / 2, -img.height / 2);
          
          resolve({
            dataUrl: canvas.toDataURL("image/jpeg", quality[0] / 100),
            width: canvas.width,
            height: canvas.height,
          });
        } else {
          reject(new Error("Failed to get canvas context"));
        }
      };
      img.onerror = reject;
      img.src = src;
    });
  };

  const clearAll = () => {
    images.forEach(img => URL.revokeObjectURL(img.preview));
    setImages([]);
    toast.info("All images cleared.");
  };

  const totalSize = images.reduce((acc, img) => acc + img.file.size, 0);

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/30">
      <div className="container mx-auto px-4 py-8 md:py-12 max-w-7xl">
        {/* Header */}
        <div className="text-center mb-8 md:mb-12">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="p-3 bg-primary/10 rounded-2xl">
              <FileImage className="h-8 w-8 text-primary" />
            </div>
          </div>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-3">
            Image to PDF Converter
          </h1>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            Convert your images to a PDF document instantly. Drag, drop, and reorder your images before downloading.
          </p>
        </div>

        {/* Upload Zone */}
        <div
          {...getRootProps()}
          className={`
            relative border-2 border-dashed rounded-2xl p-8 md:p-12 text-center cursor-pointer transition-all duration-300
            ${isDragActive 
              ? "border-primary bg-primary/5 scale-[1.02]" 
              : "border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/50"
            }
          `}
        >
          <input {...getInputProps()} />
          <div className="flex flex-col items-center gap-4">
            <div className={`p-4 rounded-full transition-colors ${isDragActive ? "bg-primary/20" : "bg-muted"}`}>
              <Upload className={`h-8 w-8 transition-colors ${isDragActive ? "text-primary" : "text-muted-foreground"}`} />
            </div>
            <div>
              <p className="text-lg font-semibold mb-1">
                {isDragActive ? "Drop your images here" : "Drag & drop images here"}
              </p>
              <p className="text-sm text-muted-foreground">
                or click to browse • Supports JPG, PNG, GIF, WebP
              </p>
            </div>
          </div>
        </div>

        {/* Image Grid */}
        {images.length > 0 && (
          <div className="mt-8">
            {/* Stats Bar */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6 p-4 bg-card rounded-xl border">
              <div className="flex flex-wrap gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <ImageIcon className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium">{images.length} image{images.length !== 1 ? "s" : ""}</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <span>•</span>
                  <span>{(totalSize / 1024 / 1024).toFixed(2)} MB total</span>
                </div>
              </div>
              <div className="flex gap-2 flex-wrap">
                <Button variant="outline" size="sm" onClick={clearAll}>
                  Clear All
                </Button>
                <Button variant="outline" size="sm" onClick={autoSortImages} className="gap-2">
                  <ArrowUpDown className="h-4 w-4" />
                  Auto Sort
                </Button>
                <Button
                  onClick={generatePDF}
                  disabled={isGenerating}
                  size="sm"
                  className="gap-2"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4" />
                      Download PDF
                    </>
                  )}
                </Button>
              </div>
            </div>

            {/* Filename Input & Settings */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
              {/* Filename */}
              <div className="lg:col-span-1 p-4 bg-card rounded-xl border">
                <div className="flex items-center gap-2 mb-3">
                  <FileText className="h-5 w-5 text-primary" />
                  <Label htmlFor="filename" className="text-sm font-semibold">
                    Output File Name
                  </Label>
                </div>
                <Input
                  id="filename"
                  type="text"
                  placeholder="Enter filename (default: image2pdf)"
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  className="max-w-md"
                />
                <p className="text-xs text-muted-foreground mt-2">
                  Leave empty to use default filename "image2pdf.pdf"
                </p>
              </div>

              {/* PDF Settings */}
              <div className="lg:col-span-2 p-4 bg-card rounded-xl border">
                <Collapsible open={settingsOpen} onOpenChange={setSettingsOpen}>
                  <CollapsibleTrigger asChild>
                    <Button variant="ghost" className="w-full justify-between px-0">
                      <div className="flex items-center gap-2">
                        <Settings className="h-5 w-5 text-primary" />
                        <span className="font-semibold">PDF Settings</span>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {settingsOpen ? "Hide" : "Show"}
                      </span>
                    </Button>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="mt-4 space-y-4">
                    <Separator />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Page Size */}
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">Page Size</Label>
                        <Select value={pageSize} onValueChange={(value: PageSize) => setPageSize(value)}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="a4">A4 (210 x 297 mm)</SelectItem>
                            <SelectItem value="letter">Letter (216 x 279 mm)</SelectItem>
                            <SelectItem value="legal">Legal (216 x 356 mm)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Orientation */}
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">Orientation</Label>
                        <Select value={orientation} onValueChange={(value: PageOrientation) => setOrientation(value)}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="portrait">Portrait</SelectItem>
                            <SelectItem value="landscape">Landscape</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Quality */}
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <Label className="text-sm font-medium">Image Quality</Label>
                          <span className="text-sm text-muted-foreground">{quality[0]}%</span>
                        </div>
                        <Slider
                          value={quality}
                          onValueChange={setQuality}
                          min={10}
                          max={100}
                          step={5}
                          className="w-full"
                        />
                      </div>

                      {/* Margin */}
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <Label className="text-sm font-medium">Page Margin</Label>
                          <span className="text-sm text-muted-foreground">{margin[0]} mm</span>
                        </div>
                        <Slider
                          value={margin}
                          onValueChange={setMargin}
                          min={0}
                          max={20}
                          step={1}
                          className="w-full"
                        />
                      </div>
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              </div>
            </div>

            {/* Sortable Image List */}
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={images.map(img => img.id)} strategy={verticalListSortingStrategy}>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                  {images.map((image) => (
                    <SortableImage 
                      key={image.id} 
                      image={image} 
                      onRemove={removeImage}
                      onRotate={rotateImage}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          </div>
        )}

        {/* Empty State */}
        {images.length === 0 && (
          <div className="mt-12 text-center">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-muted/50 mb-4">
              <ImageIcon className="h-10 w-10 text-muted-foreground/50" />
            </div>
            <p className="text-muted-foreground text-lg">
              No images added yet. Upload some images to get started!
            </p>
          </div>
        )}
      </div>
    </div>
  );
}