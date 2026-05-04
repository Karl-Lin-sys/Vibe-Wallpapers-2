import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI } from '@google/genai';
import { Download, RefreshCw, X, Sparkles, Loader2 } from 'lucide-react';
import { nanoid } from 'nanoid';

// Initialize Gemini API
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

type Wallpaper = {
  id: string;
  url: string;
  prompt: string;
};

export default function App() {
  const [vibe, setVibe] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [wallpapers, setWallpapers] = useState<Wallpaper[]>([]);
  const [selectedImage, setSelectedImage] = useState<Wallpaper | null>(null);
  const [isRemixing, setIsRemixing] = useState(false);

  const generateWallpapers = async (promptText: string, referenceImageBase64?: string) => {
    if (!promptText.trim() && !referenceImageBase64) return;
    
    setIsGenerating(true);
    try {
      // In a real scenario with Imagen we'd use gemini-3.1-flash-image-preview
      // Note: In client-side, we can generate via the SDK.
      // But Since Gemini image generation outputs one image at a time (or few), we will generate 4.
      
      const generatedImages: Wallpaper[] = [];
      const numImages = 4;

      // We'll run them in parallel to save time
      const generationPromises = Array.from({ length: numImages }).map(async () => {
        const contents: any[] = [];
        
        if (referenceImageBase64) {
          contents.push({
            inlineData: {
              data: referenceImageBase64.split(',')[1] || referenceImageBase64,
              mimeType: 'image/png'
            }
          });
          contents.push({ text: `Remix this image with the vibe: ${promptText || 'make it 9:16 mobile wallpaper'}` });
        } else {
          contents.push({ text: `Mobile phone wallpaper, 9:16 aspect ratio, masterpiece, high quality, vibe: ${promptText}` });
        }

        const response = await ai.models.generateContent({
          model: 'gemini-3.1-flash-image-preview',
          contents: { parts: contents },
          config: {
            imageConfig: {
              aspectRatio: '9:16',
              imageSize: '1K'
            }
          }
        });

        // Find the image part
        let imageUrl = '';
        for (const part of response.candidates?.[0]?.content?.parts || []) {
          if (part.inlineData) {
            imageUrl = `data:image/png;base64,${part.inlineData.data}`;
            break;
          }
        }
        
        if (imageUrl) {
          return {
            id: nanoid(),
            url: imageUrl,
            prompt: promptText
          };
        }
        return null;
      });

      const results = await Promise.all(generationPromises);
      const newWallpapers = results.filter((r): r is Wallpaper => r !== null);
      
      if (newWallpapers.length > 0) {
        setWallpapers(newWallpapers);
        setSelectedImage(null); // Return to grid view
      }
    } catch (error) {
      console.error('Generation error:', error);
      alert('Failed to generate wallpapers. Please try again.');
    } finally {
      setIsGenerating(false);
      setIsRemixing(false);
    }
  };

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    generateWallpapers(vibe);
  };

  const handleRemix = () => {
    if (!selectedImage) return;
    setIsRemixing(true);
    // Vibe can be updated by user before hitting remix, or we use current text box
    generateWallpapers(vibe || selectedImage.prompt, selectedImage.url);
  };

  const handleDownload = (wallpaper: Wallpaper) => {
    const link = document.createElement('a');
    link.href = wallpaper.url;
    link.download = `vibe-wallpaper-${wallpaper.id}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-50 font-sans selection:bg-indigo-500/30">
      <main className="max-w-md mx-auto min-h-screen flex flex-col relative px-4 py-8 overflow-hidden">
        
        <header className="mb-8 text-center mt-4">
          <h1 className="text-3xl font-semibold tracking-tight text-transparent bg-clip-text bg-gradient-to-br from-indigo-400 via-purple-400 to-pink-400 mb-2">
            Vibe Wallpapers
          </h1>
          <p className="text-zinc-400 text-sm">Describe your vibe. Get unique 9:16 wallpapers.</p>
        </header>

        <form onSubmit={handleGenerate} className="mb-8 relative z-10 block">
          <div className="relative group">
            <input
              type="text"
              value={vibe}
              onChange={(e) => setVibe(e.target.value)}
              placeholder="e.g. rainy cyberpunk lo-fi"
              className="w-full bg-zinc-900/50 border border-zinc-800 rounded-2xl px-5 py-4 text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all shadow-inner backdrop-blur-sm"
              disabled={isGenerating}
            />
            <button
              type="submit"
              disabled={isGenerating || !vibe.trim()}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-indigo-500 text-white rounded-xl hover:bg-indigo-600 disabled:opacity-50 disabled:hover:bg-indigo-500 transition-all flex items-center justify-center cursor-pointer"
            >
              {isGenerating ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Sparkles className="w-5 h-5" />
              )}
            </button>
          </div>
        </form>

        <div className="flex-1 overflow-y-auto pb-20 custom-scrollbar">
          {wallpapers.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center opacity-40 py-20">
              <Sparkles className="w-12 h-12 mb-4 text-zinc-500" />
              <p>Your generated wallpapers will appear here.</p>
            </div>
          ) : (
            <motion.div 
              className="grid grid-cols-2 gap-4"
              initial="hidden"
              animate="visible"
              variants={{
                hidden: { opacity: 0 },
                visible: {
                  opacity: 1,
                  transition: {
                    staggerChildren: 0.1
                  }
                }
              }}
            >
              {wallpapers.map((wp) => (
                <motion.div
                  key={wp.id}
                  variants={{
                    hidden: { opacity: 0, y: 20 },
                    visible: { opacity: 1, y: 0 }
                  }}
                  className="relative aspect-[9/16] rounded-2xl overflow-hidden cursor-pointer group bg-zinc-900 border border-zinc-800/50 hover:border-indigo-500/30 transition-colors shadow-lg"
                  onClick={() => setSelectedImage(wp)}
                  layoutId={`wp-container-${wp.id}`}
                >
                  <motion.img 
                    src={wp.url} 
                    alt={wp.prompt} 
                    className="w-full h-full object-cover"
                    layoutId={`wp-img-${wp.id}`}
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <span className="text-white font-medium text-sm px-3 py-1.5 bg-black/40 backdrop-blur-md rounded-full">
                      View
                    </span>
                  </div>
                </motion.div>
              ))}
            </motion.div>
          )}
        </div>

      </main>

      {/* Full Screen Modal */}
      <AnimatePresence>
        {selectedImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-xl p-4 sm:p-8"
          >
            <button
              onClick={() => !isGenerating && setSelectedImage(null)}
              className="absolute top-6 right-6 p-2 text-white/50 hover:text-white bg-black/20 hover:bg-black/40 rounded-full transition-all z-10 cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>

            <div className="relative w-full max-w-[400px] aspect-[9/16] flex flex-col items-center justify-center">
              <motion.div 
                className="relative w-full h-full rounded-2xl overflow-hidden shadow-2xl shadow-indigo-500/10"
                layoutId={`wp-container-${selectedImage.id}`}
              >
                <motion.img
                  src={selectedImage.url}
                  alt={selectedImage.prompt}
                  className="w-full h-full object-cover"
                  layoutId={`wp-img-${selectedImage.id}`}
                  referrerPolicy="no-referrer"
                />
                
                {isGenerating && (
                  <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center backdrop-blur-sm">
                    <Loader2 className="w-10 h-10 animate-spin text-indigo-400 mb-4" />
                    <p className="text-indigo-200 font-medium animate-pulse">Remixing vibe...</p>
                  </div>
                )}
              </motion.div>

              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                transition={{ delay: 0.2 }}
                className="absolute bottom-6 flex items-center gap-4 w-full px-6"
              >
                <button
                  onClick={() => handleDownload(selectedImage)}
                  disabled={isGenerating}
                  className="flex-1 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/10 text-white rounded-2xl py-4 flex items-center justify-center gap-2 font-medium transition-all cursor-pointer"
                >
                  <Download className="w-5 h-5" />
                  Save
                </button>
                <button
                  onClick={handleRemix}
                  disabled={isGenerating}
                  className="flex-1 bg-indigo-500 hover:bg-indigo-600 text-white rounded-2xl py-4 flex items-center justify-center gap-2 font-medium shadow-lg shadow-indigo-500/20 transition-all cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-5 h-5 ${isGenerating ? 'animate-spin' : ''}`} />
                  Remix
                </button>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
