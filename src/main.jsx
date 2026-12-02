import { createRoot } from 'react-dom/client';
import ChristmasTree from './ChristmasTree.jsx';
import './index.css';

// Props mirror the design's tweakables: density 'Light' | 'Full' | 'Lush', rotationSpeed 0–3, cursorTrail boolean.
createRoot(document.getElementById('root')).render(
  <ChristmasTree density="Full" rotationSpeed={1} cursorTrail />
);
