/**
 * Dados iniciais de cada modelo de workspace (metas, hábitos, dieta, mapa mental…).
 * Fica em lib/ porque o Sonnet (lib/notebook/templates.ts) e os Tópicos do feed
 * usam a mesma estrutura, e lib não deve depender de componentes.
 */
import type { TopicTemplateType, TopicWorkspaceData } from '@/types/database';

export function buildInitialWorkspaceData(template: TopicTemplateType): TopicWorkspaceData {
  const uid = () => Math.random().toString(36).slice(2, 8);

  switch (template) {
    case 'goals':
      return {
        goals: [
          {
            id: `goal-${uid()}`,
            title: 'Definir primeira meta do projeto',
            targetValue: '100% concluído',
            priority: 'high',
            progress: 25,
          },
        ],
      };

    case 'habits':
      return {
        habitColumns: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'],
        habits: [
          { id: `hab-${uid()}`, name: 'Hábito diário', checks: [true, false, false, false, false, false, false] },
        ],
      };

    case 'tasks':
      return {
        tasks: [
          {
            id: `tsk-${uid()}`,
            title: 'Primeira tarefa da lista',
            status: 'in_progress',
            assignee: 'Autor',
            priority: 'medium',
          },
        ],
      };

    case 'writing':
      return { writings: [] };

    case 'diet':
      return {
        waterGlasses: 0,
        dietMeals: [
          {
            id: `meal-${uid()}`,
            time: '08:00 · Refeição 01',
            foods: 'Descreva os alimentos...',
            calories: 350,
            proteinGrams: 20,
            completed: false,
          },
        ],
      };

    case 'agenda':
      return {
        agendaEvents: [
          {
            id: `evt-${uid()}`,
            date: new Date().toISOString().slice(0, 10),
            time: '19:00',
            title: 'Compromisso ou estudo semanal',
            location: 'Local ou link',
            category: 'Geral',
            color: '#38bdf8',
          },
        ],
      };

    case 'roadmap':
      return {
        roadmapSteps: [
          {
            id: `step-${uid()}`,
            phase: 'Fase 01 · Planeamento',
            title: 'Marco Inicial',
            description: 'Definição dos objetivos principais.',
            status: 'planned',
          },
        ],
      };

    case 'mindmap': {
      const centerId = 'node-center';
      return {
        mindMapNodes: [
          {
            id: centerId,
            label: 'Ideia Central',
            note: 'Ponto de partida',
            x: 50,
            y: 45,
            color: '#2563eb',
            icon: '00',
          },
        ],
        mindMapEdges: [],
      };
    }

    case 'blank_db':
      return {
        customTable: [
          ['Item', 'Categoria', 'Status', 'Notas'],
          ['Registo 01', 'Geral', 'Ativo', 'Observação inicial'],
        ],
      };

    default:
      return {};
  }
}
