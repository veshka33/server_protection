import React from 'react';

export interface TaskState {
  scannedEnemy: boolean;
  defendedNode: boolean;
  tacticalHit: boolean;
}

interface TasksWindowProps {
  tasks: TaskState;
  onClose: () => void;
}

export const TasksWindow: React.FC<TasksWindowProps> = ({ tasks, onClose }) => {
  const doneCount =
    (tasks.scannedEnemy ? 1 : 0) + (tasks.defendedNode ? 1 : 0) + (tasks.tacticalHit ? 1 : 0);

  return (
    <div className="tasks-window">
      <div className="win-titlebar">
        <span>Tasks ({doneCount}/3)</span>
        <button className="win-titlebar-btn" onClick={onClose} title="Скрыть">×</button>
      </div>
      <div className="tasks-body">
        <div className={`task-row ${tasks.scannedEnemy ? 'done' : ''}`}>
          <span>{tasks.scannedEnemy ? '☑' : '☐'}</span>
          <span>Разведка: сделай <b>nmap</b> по врагу (+$80)</span>
        </div>
        <div className={`task-row ${tasks.defendedNode ? 'done' : ''}`}>
          <span>{tasks.defendedNode ? '☑' : '☐'}</span>
          <span>Защита: <b>Patch</b> или построй FW/IDS (+$80)</span>
        </div>
        <div className={`task-row ${tasks.tacticalHit ? 'done' : ''}`}>
          <span>{tasks.tacticalHit ? '☑' : '☐'}</span>
          <span>Удар: атакуй <b>просканированный</b> узел (+$80)</span>
        </div>
      </div>
    </div>
  );
};
