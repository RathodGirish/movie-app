// src/pages/Shop.tsx
import { useState, useEffect } from 'react';
import { Check, Crown, Sparkles, X, ZoomIn } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { PDFTemplatePreview } from '@/components/ui/PDFTemplatePreview';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAuth } from '@/contexts/AuthContext';

interface Template {
  id: string;
  name: string;
  description: string;
  thumbnail: string;
  category: 'modern' | 'classic' | 'minimal' | 'corporate' | 'creative';
  isPremium: boolean;
  tags: string[];
  features: string[];
}

const TEMPLATES: Template[] = [
  {
    id: 'template-one',
    name: 'Classic Red Border',
    description: 'Traditional invoice with elegant red borders and formal layout. Perfect for established businesses.',
    thumbnail: 'https://images.unsplash.com/photo-1554224311-beee4ece0708?w=400&h=300&fit=crop',
    category: 'classic',
    isPremium: false,
    tags: ['formal', 'traditional', 'professional'],
    features: ['Red border design', 'Two-column layout', 'GST compliant', 'Bank details section']
  },
  {
    id: 'template-two',
    name: 'Modern Blue Gradient',
    description: 'Contemporary design with blue gradient header and clean lines. Great for tech companies.',
    thumbnail: 'https://images.unsplash.com/photo-1557804506-669a67965ba0?w=400&h=300&fit=crop',
    category: 'modern',
    isPremium: false,
    tags: ['modern', 'clean', 'tech'],
    features: ['Gradient header', 'Modern typography', 'Responsive layout', 'Minimalist footer']
  },
  {
    id: 'template-three',
    name: 'Minimal Black & White',
    description: 'Ultra-clean minimalist design focusing on clarity and readability.',
    thumbnail: 'https://images.unsplash.com/photo-1586281380349-632531db7ed4?w=400&h=300&fit=crop',
    category: 'minimal',
    isPremium: true,
    tags: ['minimal', 'simple', 'elegant'],
    features: ['Zero clutter', 'Maximum readability', 'Professional spacing', 'Subtle dividers']
  },
];

const STORAGE_KEY = 'selected_invoice_template';

export default function Shop() {
  const [previewTemplate, setPreviewTemplate] = useState<Template | null>(null);
  const { toast } = useToast();
  const { selectedTemplate, setSelectedTemplate } = useAuth();
  console.log(selectedTemplate, "///////////////shop");
  const handleSelectTemplate = (template: Template) => {
    if (template.isPremium) {
      toast({
        title: "Premium Template",
        description: "This is a premium template. Upgrade your account to use it.",
        variant: "default",
      });
      return;
    }

    setSelectedTemplate(template.id);
    localStorage.setItem(STORAGE_KEY, template.id);
    setPreviewTemplate(null); // Close modal after selection

    toast({
      title: "Template Selected",
      description: `${template.name} is now your active invoice template.`,
    });
  };

  const handlePreviewClick = (template: Template, e: React.MouseEvent) => {
    e.stopPropagation();
    setPreviewTemplate(template);
  };

  const freeTemplates = TEMPLATES.filter(t => !t.isPremium);
  const premiumTemplates = TEMPLATES.filter(t => t.isPremium);

  const renderTemplateCard = (template: Template) => (
    <div
      key={template.id}
      className={`flex flex-row relative h-96 border-2 rounded-lg overflow-hidden transition-all hover:shadow-lg ${selectedTemplate === template.id
          ? 'border-blue-500 ring-2 ring-blue-200'
          : 'border-gray-200 hover:border-gray-400'
        }`}
    >
      {selectedTemplate === template.id && (
        <div className="absolute top-3 right-3 z-10 bg-blue-500 text-white rounded-full p-1.5">
          <Check className="w-4 h-4" />
        </div>
      )}

      {template.isPremium && (
        <div className="absolute top-3 left-3 z-10">
          <Badge className="bg-gradient-to-r from-yellow-500 to-orange-500 text-white border-0">
            <Crown className="w-3 h-3 mr-1" />
            Premium
          </Badge>
        </div>
      )}

      <div
        className="relative w-72 h-full bg-gradient-to-br from-gray-100 to-gray-200 overflow-hidden cursor-pointer group"
        onClick={(e) => handlePreviewClick(template, e)}
      >
        <PDFTemplatePreview
          templateId={template.id}
          scale={1}
          className="w-full h-full"
        />
        <div className="absolute inset-0 bg-black/10 group-hover:bg-black/20 transition-colors" />

        {/* Zoom icon overlay */}
        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
          <div className="bg-white/90 rounded-full p-3">
            <ZoomIn className="w-6 h-6 text-gray-700" />
          </div>
        </div>
      </div>

      <div className="p-5 w-1/2">
        <h3 className="font-semibold text-lg mb-2">{template.name}</h3>
        <p className="text-sm text-gray-600 mb-3 line-clamp-2">{template.description}</p>

        <div className="flex flex-wrap gap-1.5 mb-3">
          {template.tags.map(tag => (
            <Badge key={tag} variant="secondary" className="text-xs">
              {tag}
            </Badge>
          ))}
        </div>

        <div className="space-y-1.5 mb-4">
          {template.features.slice(0, 3).map((feature, idx) => (
            <div key={idx} className="flex items-start text-xs text-gray-600">
              <Check className="w-3 h-3 mr-1.5 mt-0.5 text-green-500 flex-shrink-0" />
              <span>{feature}</span>
            </div>
          ))}
        </div>

        <Button
          onClick={() => handleSelectTemplate(template)}
          className={`w-full ${selectedTemplate === template.id
              ? 'bg-green-500 hover:bg-green-600'
              : template.isPremium
                ? 'bg-gradient-to-r from-yellow-500 to-orange-500 hover:from-yellow-600 hover:to-orange-600'
                : 'bg-blue-500 hover:bg-blue-600'
            }`}
        >
          {selectedTemplate === template.id ? (
            <>
              <Check className="w-4 h-4 mr-2" />
              Active Template
            </>
          ) : template.isPremium ? (
            <>
              <Crown className="w-4 h-4 mr-2" />
              Upgrade to Use
            </>
          ) : (
            'Use This Template'
          )}
        </Button>
      </div>
    </div>
  );

  return (
    <>
      <div className="container mx-auto py-8 px-4">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-3">
            <Sparkles className="w-8 h-8 text-blue-500" />
            <h1 className="text-3xl font-bold">Invoice Templates</h1>
          </div>
          <p className="text-gray-600">
            Choose a template for your invoices. Click on any preview to see it in full size.
          </p>
        </div>

        <div className="space-y-10">
          <div>
            <div className="flex items-center gap-2 mb-5">
              <h2 className="text-2xl font-bold">Free Templates</h2>
              <Badge variant="secondary">{freeTemplates.length} Available</Badge>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-1 lg:grid-cols-2 gap-6">
              {freeTemplates.map(renderTemplateCard)}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <h2 className="text-2xl font-bold">Premium Templates</h2>
                <Badge className="bg-gradient-to-r from-yellow-500 to-orange-500 border-0">
                  <Crown className="w-3 h-3 mr-1" />
                  Premium
                </Badge>
              </div>
              <Button className="bg-gradient-to-r from-yellow-500 to-orange-500 hover:from-yellow-600 hover:to-orange-600">
                <Crown className="w-4 h-4 mr-2" />
                Upgrade to Premium
              </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-1 lg:grid-cols-2 gap-6">
              {premiumTemplates.map(renderTemplateCard)}
            </div>
          </div>
        </div>
      </div>

      {/* Preview Modal */}
      <Dialog open={!!previewTemplate} onOpenChange={() => setPreviewTemplate(null)}>
        <DialogContent className="max-w-4xl h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              {previewTemplate?.name}
              {previewTemplate?.isPremium && (
                <Badge className="bg-gradient-to-r from-yellow-500 to-orange-500 text-white border-0">
                  <Crown className="w-3 h-3 mr-1" />
                  Premium
                </Badge>
              )}
            </DialogTitle>
            <DialogDescription>
              {previewTemplate?.description}
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-hidden bg-gray-100 rounded-lg">
            {previewTemplate && (
              <PDFTemplatePreview
                scale={2}
                templateId={previewTemplate.id}
                className="w-full h-full"
              />
            )}
          </div>

          <div className="flex items-center justify-between pt-4 border-t">
            <div className="flex flex-wrap gap-2">
              {previewTemplate?.tags.map(tag => (
                <Badge key={tag} variant="secondary" className="text-xs">
                  {tag}
                </Badge>
              ))}
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setPreviewTemplate(null)}
              >
                Close
              </Button>
              <Button
                onClick={() => previewTemplate && handleSelectTemplate(previewTemplate)}
                className={
                  selectedTemplate === previewTemplate?.id
                    ? 'bg-green-500 hover:bg-green-600'
                    : previewTemplate?.isPremium
                      ? 'bg-gradient-to-r from-yellow-500 to-orange-500 hover:from-yellow-600 hover:to-orange-600'
                      : 'bg-blue-500 hover:bg-blue-600'
                }
              >
                {selectedTemplate === previewTemplate?.id ? (
                  <>
                    <Check className="w-4 h-4 mr-2" />
                    Active Template
                  </>
                ) : previewTemplate?.isPremium ? (
                  <>
                    <Crown className="w-4 h-4 mr-2" />
                    Upgrade to Use
                  </>
                ) : (
                  'Use This Template'
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}