"use client";

import { useState } from "react";
import { useTranslations } from "@/app/hooks/useTranslations";

export function useOrderableRows({
  rows,
  setRows,
  idField,
  endpoint,
  disabled = false,
}) {
  const t = useTranslations();
  const ro = t.geral.reorder;
  const [draggedId, setDraggedId] = useState(null);
  const [isSavingOrder, setIsSavingOrder] = useState(false);

  async function moveRow(targetId, event) {
    event.preventDefault();

    const sourceIndex = rows.findIndex((row) => row[idField] === draggedId);
    const targetIndex = rows.findIndex((row) => row[idField] === targetId);
    setDraggedId(null);

    if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) return;

    const reordered = [...rows];
    const [movedRow] = reordered.splice(sourceIndex, 1);
    reordered.splice(targetIndex, 0, movedRow);
    setRows(reordered);
    setIsSavingOrder(true);

    try {
      const response = await fetch(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ids: reordered.map((row) => row[idField]),
        }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || ro.saveError);
      }

      setRows(
        reordered.map((row, index) => ({
          ...row,
          order_id: index + 1,
        }))
      );
    } catch (error) {
      console.error(error);
      setRows(rows);
      alert(error.message || ro.saveError);
    } finally {
      setIsSavingOrder(false);
    }
  }

  function getDragHandleProps(id) {
    return {
      type: "button",
      draggable: !disabled && !isSavingOrder,
      disabled: disabled || isSavingOrder,
      onDragStart: (event) => {
        setDraggedId(id);
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", String(id));
      },
      onDragEnd: () => setDraggedId(null),
      title: disabled
        ? ro.clearSearch
        : ro.dragToReorder,
      "aria-label": ro.dragToReorder,
    };
  }

  function getDropTargetProps(id) {
    return {
      onDragOver: (event) => {
        if (!disabled && draggedId !== null && !isSavingOrder) {
          event.preventDefault();
          event.dataTransfer.dropEffect = "move";
        }
      },
      onDrop: (event) => {
        if (!disabled && !isSavingOrder) {
          void moveRow(id, event);
        }
      },
    };
  }

  return {
    getDragHandleProps,
    getDropTargetProps,
    isSavingOrder,
  };
}
