"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Editor from "@/components/editor/page.js";
import CreateOutletAccessPointModal from "@/components/accessPoints/CreateOutletAccessPointModal";
import ItemModal from "@/components/items/ItemModal";
import PlanLimitModal from "@/components/PlanLimitModal";
import Topbar from "@/components/layout/Topbar";
import BulkReplicateModal from "@/components/schedules/BulkReplicateModal";
import { getReservationShifts, translateShiftLabel } from "@/lib/reservationShifts";
import { useTranslations } from "@/app/hooks/useTranslations";
import { QRCodeCanvas } from "qrcode.react";
import { IoQrCode } from "react-icons/io5";
import { useOrderableRows } from "@/hooks/useOrderableRows";
import {
  LuGripVertical,
  LuImage,
  LuRefreshCw,
  LuUpload,
  LuX,
} from "react-icons/lu";
import { FaPencilAlt, FaTrashAlt } from "react-icons/fa";

const SCHEDULE_DAYS = [
  { key: "segunda", label: "Segunda-feira" },
  { key: "terca", label: "Terça-feira" },
  { key: "quarta", label: "Quarta-feira" },
  { key: "quinta", label: "Quinta-feira" },
  { key: "sexta", label: "Sexta-feira" },
  { key: "sabado", label: "Sábado" },
  { key: "domingo", label: "Domingo" },
];

const DEFAULT_SCHEDULE_SLOT_DURATION = 30;
const CLOSED_SCHEDULE_VALUE = "__closed__";

function createEmptyScheduleDraft() {
  return {
    name: "",
    slotDuration: DEFAULT_SCHEDULE_SLOT_DURATION,
    days: Object.fromEntries(SCHEDULE_DAYS.map(({ key }) => [key, []])),
  };
}

function getScheduleTimeOptions(
  slotDuration,
  includeMidnight = false,
  currentValue = ""
) {
  const options = Array.from(
    { length: Math.ceil((24 * 60) / slotDuration) },
    (_, index) => {
      const totalMinutes = index * slotDuration;
      return `${String(Math.floor(totalMinutes / 60)).padStart(2, "0")}:${String(
        totalMinutes % 60
      ).padStart(2, "0")}`;
    }
  );

  if (includeMidnight) options.push("24:00");
  if (currentValue && !options.includes(currentValue)) {
    options.push(currentValue);
    options.sort();
  }
  return options;
}

function getScheduleMinutes(time) {
  if (time === "24:00") return 24 * 60;
  if (typeof time !== "string" || !/^\d{2}:\d{2}$/.test(time)) return null;

  const [hours, minutes] = time.split(":").map(Number);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function getScheduleName(schedule, scheduleLabel = "Horário") {
  let data = schedule.schedule_json;

  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      data = null;
    }
  }

  return data?.name || `${scheduleLabel} ${schedule.schedule_id}`;
}

function getScheduleInfoLines(schedule, selectedShiftIndexes) {
  if (!schedule) return [];

  let data = schedule.schedule_json;
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      data = null;
    }
  }

  const lines = SCHEDULE_DAYS.flatMap(({ key, label }) => {
    const times = Array.isArray(data?.days?.[key]) ? data.days[key] : [];
    const ranges = times
      .filter(
        (time, shiftIndex) =>
          selectedShiftIndexes.includes(shiftIndex) &&
          time?.start &&
          time?.end
      )
      .map((time) => `${time.start}–${time.end}`);

    return [
      { key, label, value: ranges.length ? ranges.join(", ") : CLOSED_SCHEDULE_VALUE },
    ];
  });

  return lines;
}

function hasValidPositiveIntegerDuration(duration) {
  return (
    Boolean(duration) &&
    Number.isSafeInteger(Number(duration)) &&
    Number(duration) > 0
  );
}

function ScheduleShiftSelector({
  idPrefix,
  shifts,
  selectedShiftIndexes,
  onChange,
}) {
  const t = useTranslations();
  if (shifts.length === 0) return null;

  return (
    <fieldset className="flex flex-col gap-2 rounded-lg border border-gray-200 p-3">
      <legend className="px-1 text-xs font-bold text-gray-500">
        {t.backend.outlets.shiftsToUse}
      </legend>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {shifts.map((shift) => (
          <label
            key={shift.shift_index}
            htmlFor={`${idPrefix}-${shift.shift_index}`}
            className="flex items-center gap-2 text-sm text-gray-700"
          >
            <input
              id={`${idPrefix}-${shift.shift_index}`}
              type="checkbox"
              checked={selectedShiftIndexes.includes(shift.shift_index)}
              onChange={(event) =>
                onChange(
                  event.target.checked
                    ? [...selectedShiftIndexes, shift.shift_index]
                    : selectedShiftIndexes.filter(
                        (index) => index !== shift.shift_index
                      )
                )
              }
              className="h-4 w-4 accent-red-500"
            />
            {translateShiftLabel(shift.label, t.backend.outlets.shiftN)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function ScheduleInfo({ schedule, selectedShiftIndexes }) {
  const t = useTranslations();
  const op = t.backend.outlets;
  const infoLines = getScheduleInfoLines(schedule, selectedShiftIndexes);

  return (
    <details className="group relative inline-flex">
      <summary
        aria-label={op.scheduleInfo}
        className="inline-grid h-5 w-5 cursor-pointer list-none place-items-center rounded-full bg-blue-50 text-xs font-bold leading-none text-blue-700 shadow-sm transition hover:bg-blue-100 hover:text-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-1 active:scale-95 marker:hidden"
      >
        <span className="block translate-y-[4px] leading-none not-italic">i</span>
      </summary>
      <div className="absolute left-0 top-full z-50 mt-2 hidden w-80 max-w-[85vw] rounded-xl border border-gray-200 bg-white p-3 text-xs font-normal text-gray-700 shadow-xl group-open:block group-hover:block group-focus-within:block">
        <p className="mb-2 border-b border-gray-100 pb-2 font-semibold text-gray-800">
          {schedule ? getScheduleName(schedule, op.schedule) : op.scheduleDetails}
        </p>
        {schedule ? (
          <ul className="flex flex-col gap-1">
            {infoLines.map(({ key, label, value }) => (
              <li key={key} className="flex items-start justify-between gap-3">
                <span className="text-gray-600">{t.backend.schedules.days[key] || label}</span>
                <span className={value === CLOSED_SCHEDULE_VALUE ? "text-gray-400" : "text-right font-medium text-gray-800"}>
                  {value === CLOSED_SCHEDULE_VALUE ? t.geral.schedule.closed : value}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p>{op.selectScheduleForDetails}</p>
        )}
      </div>
    </details>
  );
}

async function getOutletAccessRooms(
  outletId,
  { defaultRoomName = "Sala 1", loadError = "Não foi possível carregar os pontos de acesso." } = {}
) {
  const [pointsResponse, groupsResponse] = await Promise.all([
    fetch("/api/accessPoints"),
    fetch("/api/accessPointGroups"),
  ]);

  if (!pointsResponse.ok || !groupsResponse.ok) {
    throw new Error(loadError);
  }

  const [points, groups] = await Promise.all([
    pointsResponse.json(),
    groupsResponse.json(),
  ]);
  const outletGroups = groups.filter(
    (group) => Number(group.outlet_id) === Number(outletId)
  );
  const outletGroupIds = new Set(
    outletGroups.map((group) => group.access_point_group_id)
  );
  const rooms = outletGroups.map((group) => ({
    group,
    points: points.filter(
      (point) => point.access_point_group_id === group.access_point_group_id
    ),
  }));
  const ungroupedPoints = points.filter(
    (point) =>
      Number(point.outlet_id) === Number(outletId) &&
      point.access_point_group_id == null
  );

  if (ungroupedPoints.length) {
    rooms.push({
      group: {
        access_point_group_id: null,
        access_point_group_name: defaultRoomName,
      },
      points: ungroupedPoints,
    });
  }

  return rooms.map((room) => ({
    ...room,
    points: room.points.filter(
      (point) =>
        Number(point.outlet_id) === Number(outletId) ||
        outletGroupIds.has(point.access_point_group_id)
    ),
  }));
}

export default function OutletsPage() {
  const t = useTranslations();
  const op = t.backend.outlets;
  const ip = t.backend.imagePicker;
  const sc = t.backend.schedules;
  const scheduleDays = SCHEDULE_DAYS.map((day) => ({
    ...day,
    label: sc.days[day.key] || day.label,
  }));
  const roomLabel = (index) => op.roomN.replace("{n}", index);
  const accessRoomsOptions = {
    defaultRoomName: roomLabel(1),
    loadError: op.errors.loadAccessPoints,
  };
  const [outlets, setOutlets] = useState([]);
  const [areas, setAreas] = useState([]);
  const [languages, setLanguages] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [typologies, setTypologies] = useState([]);
  const [accessPointOptions, setAccessPointOptions] = useState([]);
  const [tableReservationItems, setTableReservationItems] = useState([]);
  const [reservationItems, setReservationItems] = useState([]);
  const [reservationItemToAddId, setReservationItemToAddId] = useState("");

  const [search, setSearch] = useState("");
  const {
    getDragHandleProps,
    getDropTargetProps,
    isSavingOrder,
  } = useOrderableRows({
    rows: outlets,
    setRows: setOutlets,
    idField: "outlet_id",
    endpoint: "/api/outlets",
    disabled: Boolean(search.trim()),
  });

  const [showModal, setShowModal] = useState(false);
  const [planLimitMessage, setPlanLimitMessage] = useState("");
  const [showCreateScheduleModal, setShowCreateScheduleModal] = useState(false);
  const [showBulkReplicateModal, setShowBulkReplicateModal] = useState(false);
  const [scheduleDraft, setScheduleDraft] = useState(createEmptyScheduleDraft);
  const [isCreatingSchedule, setIsCreatingSchedule] = useState(false);
  const [showAccessPointCreateModal, setShowAccessPointCreateModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [activeTab, setActiveTab] = useState("general");
  const [accessRooms, setAccessRooms] = useState([]);
  const [selectedRoomIndex, setSelectedRoomIndex] = useState(0);
  const [isEditingRoomName, setIsEditingRoomName] = useState(false);
  const [accessPointId, setAccessPointId] = useState("");
  const [draftTypologies, setDraftTypologies] = useState([]);
  const [draftAccessPoints, setDraftAccessPoints] = useState([]);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [visibilityUpdatingId, setVisibilityUpdatingId] = useState(null);

  const [showContentModal, setShowContentModal] = useState(false);
  const [editingReservationItem, setEditingReservationItem] = useState(null);
  const [creatingReservationItem, setCreatingReservationItem] = useState(false);
  const [selectedOutlet, setSelectedOutlet] = useState(null);
  const [editorContent, setEditorContent] = useState(null);
  const [qrOutlet, setQrOutlet] = useState(null);
  const [qrUrl, setQrUrl] = useState("");
  const [qrAccessPoints, setQrAccessPoints] = useState([]);
  const [qrAccessPointId, setQrAccessPointId] = useState("");
  const [isLoadingQrAccessPoints, setIsLoadingQrAccessPoints] = useState(false);

  const [form, setForm] = useState({
    outlet_name1: "",
    outlet_name2: "",
    outlet_name3: "",
    outlet_name4: "",
    outlet_name5: "",
    area_id: "",
    schedule_id: "",
    schedule_shifts: [],
    schedule_visible: false,
    schedule_visible_part: 2,
    associate_schedule: false,
    access_points: false,
    reservation: false,
    combine_tables: false,
    service_reservation: false,
    takeaway_order: false,
    order: false,
    instant_order: false,
  });

  // ---------------- IMAGE STATE ----------------

  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [existingImage, setExistingImage] = useState(null);
  const [showImageLibrary, setShowImageLibrary] = useState(false);
  const [imageLibrary, setImageLibrary] = useState([]);
  const [imageLibrarySearch, setImageLibrarySearch] = useState("");
  const [isLoadingImageLibrary, setIsLoadingImageLibrary] = useState(false);
  const [imageLibraryError, setImageLibraryError] = useState("");

  const filteredLibraryImages = imageLibrary.filter((image) =>
    (image.key.split("/").pop() || image.key)
      .toLowerCase()
      .includes(imageLibrarySearch.trim().toLowerCase())
  );

  function releaseImagePreview() {
    if (imagePreview?.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreview);
    }
  }

  function resetImageSelection() {
    releaseImagePreview();
    setImageFile(null);
    setImagePreview(null);
    setExistingImage(null);
    setShowImageLibrary(false);
    setImageLibrarySearch("");
  }

  function closeOutletModal() {
    resetImageSelection();
    setShowModal(false);
  }

  function updateScheduleDraftDay(dayKey, update) {
    setScheduleDraft((current) => ({
      ...current,
      days: {
        ...current.days,
        [dayKey]: update(current.days[dayKey]),
      },
    }));
  }

  function addScheduleDraftTime(dayKey) {
    updateScheduleDraftDay(dayKey, (times) => [
      ...times,
      { name: "", start: "", end: "" },
    ]);
  }

  function updateScheduleDraftTime(dayKey, timeIndex, field, value) {
    updateScheduleDraftDay(dayKey, (times) =>
      times.map((time, index) =>
        index === timeIndex ? { ...time, [field]: value } : time
      )
    );
  }

  function replicateScheduleDraftToDays(dayKeys) {
    setScheduleDraft((current) => {
      const sourceTimes = current.days[SCHEDULE_DAYS[0].key];
      return {
        ...current,
        days: {
          ...current.days,
          ...Object.fromEntries(
            dayKeys.map((dayKey) => [
              dayKey,
              sourceTimes.map((time) => ({ ...time })),
            ])
          ),
        },
      };
    });
    setShowBulkReplicateModal(false);
  }

  async function handleCreateSchedule(event) {
    event.preventDefault();
    if (!scheduleDraft.name.trim()) return;

    const hasInvalidTimes = SCHEDULE_DAYS.some(({ key }) =>
      scheduleDraft.days[key].some((time, index, times) => {
        const start = getScheduleMinutes(time.start);
        const end = getScheduleMinutes(time.end);
        const previousEnds = times
          .slice(0, index)
          .map(({ end: previousEnd }) => getScheduleMinutes(previousEnd))
          .filter((previousEnd) => previousEnd !== null);

        return (
          start === null ||
          end === null ||
          start >= end ||
          previousEnds.some((previousEnd) => start < previousEnd)
        );
      })
    );

    if (hasInvalidTimes) {
      alert(
        sc.shiftOrderError
      );
      return;
    }

    setIsCreatingSchedule(true);
    try {
      const response = await fetch("/api/schedules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schedule_json: {
            name: scheduleDraft.name.trim(),
            days: scheduleDraft.days,
          },
          slotDuration: scheduleDraft.slotDuration,
          exceptions: [],
        }),
      });
      const result = await response.json();

      if (!response.ok || !result.schedule_id) {
        throw new Error(result.error || op.errors.createSchedule);
      }

      setSchedules((current) => [...current, result]);
      setForm((current) => ({
        ...current,
        schedule_id: String(result.schedule_id),
        schedule_shifts: getReservationShifts(result.schedule_json).map(
          ({ shift_index }) => shift_index
        ),
        associate_schedule: true,
      }));
      setScheduleDraft(createEmptyScheduleDraft());
      setShowCreateScheduleModal(false);
    } catch (error) {
      console.error(error);
      alert(error.message);
    } finally {
      setIsCreatingSchedule(false);
    }
  }

  // ---------------- FETCH ----------------

  async function fetchData() {
    const [
      outletsResponse,
      areasResponse,
      languagesResponse,
      schedulesResponse,
      typologiesResponse,
      accessPointsResponse,
      itemsResponse,
    ] = await Promise.all([
      fetch("/api/outlets"),
      fetch("/api/areas"),
      fetch("/api/languages"),
      fetch("/api/schedules"),
      fetch("/api/typologies"),
      fetch("/api/accessPoints"),
      fetch("/api/products"),
    ]);

    if (
      !outletsResponse.ok ||
      !areasResponse.ok ||
      !languagesResponse.ok ||
      !schedulesResponse.ok ||
      !typologiesResponse.ok ||
      !accessPointsResponse.ok ||
      !itemsResponse.ok
    ) {
      throw new Error(op.errors.loadData);
    }

    const [outlets, areas, langs, schedules, typologies, accessPoints, items] = await Promise.all([
      outletsResponse.json(),
      areasResponse.json(),
      languagesResponse.json(),
      schedulesResponse.json(),
      typologiesResponse.json(),
      accessPointsResponse.json(),
      itemsResponse.json(),
    ]);

    const normalizedLangs = langs
      .sort((a, b) => (a.lang_order ?? 999) - (b.lang_order ?? 999))
      .map((l, i) => ({
        ...l,
        safe_order: l.lang_order ?? i + 1,
      }));

    setOutlets(outlets);
    setAreas(areas);
    setLanguages(normalizedLangs);
    setSchedules(schedules);
    setTypologies(typologies);
    setAccessPointOptions(accessPoints);
    setTableReservationItems(
      items.filter((item) => item.item_type === "Reserva de mesa")
    );
  }

  useEffect(() => {
    fetchData().catch((error) => {
      console.error(error);
      alert(error.message);
    });
  }, []);

  // ---------------- CREATE ----------------

  function openCreate() {
    setEditingId(null);
    setCreatingReservationItem(false);
    setShowAccessPointCreateModal(false);
    setDraftTypologies([]);
    setDraftAccessPoints([]);
    resetImageSelection();

    setForm({
      outlet_name1: "",
      outlet_name2: "",
      outlet_name3: "",
      outlet_name4: "",
      outlet_name5: "",
      area_id: "",
      schedule_id: "",
      schedule_shifts: [],
      schedule_visible: false,
      schedule_visible_part: 2,
      associate_schedule: false,
      access_points: false,
      reservation: false,
      combine_tables: false,
      service_reservation: false,
      takeaway_order: false,
      order: false,
      instant_order: false,
    });

    setActiveTab("general");
    setAccessRooms([{ id: null, name: roomLabel(1), points: [] }]);
    setSelectedRoomIndex(0);
    setIsEditingRoomName(false);
    setAccessPointId("");
    setShowModal(true);
    setReservationItems([]);
    setReservationItemToAddId("");
  }

  // ---------------- EDIT ----------------

  async function openEdit(outlet) {
    setEditingId(outlet.outlet_id);
    setCreatingReservationItem(false);
    setShowAccessPointCreateModal(false);
    setDraftTypologies([]);
    setDraftAccessPoints([]);
    resetImageSelection();

    const outletSchedule = schedules.find(
      (schedule) => Number(schedule.schedule_id) === Number(outlet.schedule_id)
    );
    const allShiftIndexes = getReservationShifts(
      outletSchedule?.schedule_json
    ).map(({ shift_index }) => shift_index);
    const savedShiftIndexes = Array.isArray(outlet.schedule_shifts)
      ? outlet.schedule_shifts.filter(
          (index) =>
            Number.isSafeInteger(index) && allShiftIndexes.includes(index)
        )
      : allShiftIndexes;
    setForm({
      outlet_name1: outlet.outlet_name1 || "",
      outlet_name2: outlet.outlet_name2 || "",
      outlet_name3: outlet.outlet_name3 || "",
      outlet_name4: outlet.outlet_name4 || "",
      outlet_name5: outlet.outlet_name5 || "",
      area_id: outlet.area_id || "",
      schedule_id: outlet.schedule_id ? String(outlet.schedule_id) : "",
      schedule_shifts: savedShiftIndexes,
      schedule_visible: outlet.schedule_visible ?? false,
      schedule_visible_part: outlet.schedule_visible_part ?? 2,
      associate_schedule: outlet.associate_schedule ?? false,
      access_points: outlet.access_points ?? false,
      reservation: outlet.reservation === 1 || outlet.reservation === "1",
      combine_tables: outlet.combine_tables ?? false,
      service_reservation: outlet.service_reservation ?? false,
      takeaway_order: outlet.takeaway_order ?? false,
      order: outlet.order === 1 || outlet.order === "1",
      instant_order: outlet.instant_order ?? false,
    });
    const snapshotItems = outlet.OutletItems || [];
    setReservationItems(
      snapshotItems.length
        ? snapshotItems.map((item) => ({
            ...item,
            item_id: Number(item.item_id),
            shift_index: Number(item.shift_index),
          }))
        : outlet.reservationItems?.length
          ? outlet.reservationItems.map((assignment) => {
              const item = tableReservationItems.find(
                (candidate) =>
                  Number(candidate.item_id) === Number(assignment.item_id)
              );
              return {
                ...item,
                item_id: Number(assignment.item_id),
                shift_index: Number(assignment.shift_index),
              };
            })
          : []
    );
    setReservationItemToAddId("");

    setActiveTab("general");
    setAccessRooms([{ id: null, name: roomLabel(1), points: [] }]);
    setSelectedRoomIndex(0);
    setIsEditingRoomName(false);
    setAccessPointId("");
    setImagePreview(outlet.outlet_card_background || null);
    setExistingImage(outlet.outlet_card_background || null);

    setShowModal(true);

    try {
      const rooms = await getOutletAccessRooms(outlet.outlet_id, accessRoomsOptions);
      setAccessRooms(
        rooms.length
          ? rooms.map((room) => ({
              id: room.group.access_point_group_id,
              name: room.group.access_point_group_name || op.room,
              points: room.points.map((point) => ({
                id: point.access_point_id,
                name: point.access_point_name || `${op.point} ${point.access_point_id}`,
              })),
            }))
          : [{ id: null, name: roomLabel(1), points: [] }]
      );
      setSelectedRoomIndex(0);
    } catch (error) {
      console.error(error);
      alert(error.message);
    }
  }

  // ---------------- FORM ----------------

  function handleChange(e) {
    const { name, value } = e.target;
    if (name === "schedule_id") {
      const selected = schedules.find(
        (schedule) => String(schedule.schedule_id) === value
      );
      setForm((currentForm) => ({
        ...currentForm,
        schedule_id: value,
        schedule_shifts: getReservationShifts(
          selected?.schedule_json
        ).map(({ shift_index }) => shift_index),
      }));
      return;
    }
    setForm((currentForm) => ({ ...currentForm, [name]: value }));
  }

  function addReservationItem() {
    const itemId = Number(reservationItemToAddId);
    if (!itemId) return;

    setReservationItems((currentItems) => [
      ...currentItems,
      {
        ...tableReservationItems.find(
          (item) => Number(item.item_id) === itemId
        ),
        item_id: itemId,
        shift_index: reservationShifts[0]?.shift_index ?? 0,
        reservation: false,
        takeaway_order: false,
        cart: false,
        order: false,
        checkin: false,
        client_id: crypto.randomUUID(),
      },
    ]);
    setReservationItemToAddId("");
  }

  async function handleReservationItemCreated(item, shiftIndex) {
    const response = await fetch("/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...item,
        item_type: "Reserva de mesa",
      }),
    });
    const createdItem = await response.json().catch(() => null);
    if (!response.ok || !createdItem?.item_id) {
      throw new Error(
        createdItem?.error || op.errors.createReservationItem
      );
    }

    const assignment = {
      ...createdItem,
      item_id: Number(createdItem.item_id),
      shift_index: Number(shiftIndex),
      client_id: crypto.randomUUID(),
    };
    setTableReservationItems((currentItems) => [
      ...currentItems,
      createdItem,
    ]);
    setReservationItems((currentItems) => [...currentItems, assignment]);
    setReservationItemToAddId("");
    setCreatingReservationItem(false);
  }

  async function handleReservationItemSaved(updatedItem, shiftIndex, assignmentIndex) {
    const assignment = reservationItems[assignmentIndex];
    const updatedAssignment = {
      ...assignment,
      ...updatedItem,
      shift_index: Number(shiftIndex),
    };

    const canPersistSnapshotImmediately =
      assignment.outlet_item_id &&
      Number(assignment.schedule_id) === Number(form.schedule_id);
    if (canPersistSnapshotImmediately) {
      const response = await fetch(
        `/api/outlet-items/${assignment.outlet_item_id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(updatedAssignment),
        }
      );
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(result?.error || op.errors.saveItem);
      }
      Object.assign(updatedAssignment, result);
    }

    setReservationItems((currentItems) =>
      currentItems.map((assignment, index) =>
        index === assignmentIndex
          ? updatedAssignment
          : assignment
      )
    );
    setEditingReservationItem(null);
  }

  function handleSettingChange(e) {
    const { name, checked } = e.target;

    setForm((currentForm) => {
      const requiresAccessPoints =
        currentForm.reservation ||
        currentForm.service_reservation ||
        currentForm.order ||
        currentForm.instant_order;

      if (name === "access_points" && !checked && requiresAccessPoints) {
        return currentForm;
      }

      const nextForm = {
        ...currentForm,
        [name]: checked,
      };

      if (name === "reservation" && !checked) {
        nextForm.combine_tables = false;
      }

      if (checked) {
        if (name === "reservation") {
          nextForm.service_reservation = false;
          nextForm.instant_order = false;
        } else if (name === "service_reservation") {
          nextForm.reservation = false;
          nextForm.instant_order = false;
          nextForm.takeaway_order = false;
        } else if (name === "instant_order") {
          nextForm.reservation = false;
          nextForm.service_reservation = false;
          nextForm.takeaway_order = false;
          nextForm.order = false;
        } else if (name === "takeaway_order" || name === "order") {
          nextForm.instant_order = false;
          if (name === "takeaway_order") {
            nextForm.service_reservation = false;
          }
        }

        if (
          name === "reservation" ||
          name === "service_reservation" ||
          name === "order" ||
          name === "instant_order"
        ) {
          nextForm.access_points = true;
        }
      }

      return nextForm;
    });

    if (name === "reservation" && !checked) {
      setActiveTab("general");
    }

    const accessPointsRequired =
      form.reservation ||
      form.service_reservation ||
      form.order ||
      form.instant_order;
    if (name === "access_points" && !checked && !accessPointsRequired) {
      setActiveTab("general");
    }
  }

  function addAccessPoint() {
    if (!accessPointId) return;

    const accessPoint = accessPointOptions.find(
      (point) => String(point.access_point_id) === accessPointId
    );
    if (!accessPoint) return;

    setAccessRooms((currentRooms) =>
      currentRooms.map((room, index) =>
        index === selectedRoomIndex
          ? {
              ...room,
              points: [
                ...room.points,
                {
                  id: accessPoint.access_point_id,
                  name:
                    accessPoint.access_point_name ||
                    `${op.point} ${accessPoint.access_point_id}`,
                },
              ],
            }
          : room
      )
    );
    setAccessPointId("");
  }

  function addDraftAccessPoint(accessPoint) {
    const clientId = crypto.randomUUID();
    let draftTypologyId = accessPoint.draft_typology_id;

    if (accessPoint.new_typology) {
      draftTypologyId = crypto.randomUUID();
      setDraftTypologies((currentTypologies) => [
        ...currentTypologies,
        {
          client_id: draftTypologyId,
          name: accessPoint.new_typology.name,
          seats: accessPoint.new_typology.seats,
        },
      ]);
    }

    setDraftAccessPoints((currentPoints) => [
      ...currentPoints,
      {
        client_id: clientId,
        access_point_name: accessPoint.access_point_name,
        typology_id: accessPoint.typology_id || null,
        draft_typology_id: draftTypologyId || null,
        access_point_id: null,
      },
    ]);
    updateSelectedRoom((room) => ({
      ...room,
      points: [
        ...room.points,
        {
          id: `draft:${clientId}`,
          name: accessPoint.access_point_name,
        },
      ],
    }));
    setShowAccessPointCreateModal(false);
  }

  function addSpatialArea() {
    const nextIndex = accessRooms.length + 1;
    setAccessRooms((currentRooms) => [
      ...currentRooms,
      { id: null, name: roomLabel(nextIndex), points: [] },
    ]);
    setSelectedRoomIndex(accessRooms.length);
    setIsEditingRoomName(false);
    setAccessPointId("");
  }

  function removeSpatialArea() {
    const room = accessRooms[selectedRoomIndex];
    if (!room || accessRooms.length <= 1) return;

    const roomName = room.name || roomLabel(selectedRoomIndex + 1);
    const pointsWarning = room.points.length
      ? ` ${op.roomPointsWarning.replace("{count}", room.points.length)}`
      : "";
    const confirmationMessage = `${op.confirmDeleteRoom.replace("{name}", roomName)}${pointsWarning}`;
    if (!window.confirm(confirmationMessage)) {
      return;
    }

    setAccessRooms((currentRooms) =>
      currentRooms.filter((_, index) => index !== selectedRoomIndex)
    );
    setSelectedRoomIndex((currentIndex) =>
      Math.min(currentIndex, accessRooms.length - 2)
    );
    setIsEditingRoomName(false);
    setAccessPointId("");
  }

  function updateSelectedRoom(updater) {
    setAccessRooms((currentRooms) =>
      currentRooms.map((room, index) =>
        index === selectedRoomIndex ? updater(room) : room
      )
    );
  }

  // ---------------- IMAGE UPLOAD ----------------

  async function uploadImage(file) {
    const formData = new FormData();

    formData.append("file", file);

    const response = await fetch("/api/upload", {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      throw new Error("Upload failed");
    }

    const data = await response.json();

    return data.url;
  }

  async function openImageLibrary() {
    setShowImageLibrary(true);
    setIsLoadingImageLibrary(true);
    setImageLibraryError("");

    try {
      const response = await fetch("/api/images");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || ip.loadError
        );
      }

      setImageLibrary(data);
    } catch (error) {
      console.error(error);
      setImageLibraryError(
        error.message || ip.loadError
      );
    } finally {
      setIsLoadingImageLibrary(false);
    }
  }

  function selectLibraryImage(image) {
    releaseImagePreview();
    setImageFile(null);
    setImagePreview(image.url);
    setExistingImage(image.url);
    setShowImageLibrary(false);
  }

  function selectUploadedImage(file) {
    if (!file) return;

    if (file.size > 850 * 1024) {
      alert(ip.tooLarge);
      return;
    }

    releaseImagePreview();
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setExistingImage(null);
  }

  // ---------------- CRUD ----------------

  async function persistDraftAccessPoints(outletId, rooms) {
    const roomPointIds = new Set(
      rooms.flatMap((room) => room.points.map((point) => String(point.id)))
    );
    const activeDraftPoints = draftAccessPoints.filter(
      (point) =>
        roomPointIds.has(`draft:${point.client_id}`) ||
        (point.access_point_id != null &&
          roomPointIds.has(String(point.access_point_id)))
    );
    const requiredDraftTypologyIds = new Set(
      activeDraftPoints
        .map((point) => point.draft_typology_id)
        .filter(Boolean)
    );
    const typologyIdsByDraft = new Map();

    for (const typology of draftTypologies) {
      if (!requiredDraftTypologyIds.has(typology.client_id)) continue;

      if (typology.typology_id) {
        typologyIdsByDraft.set(
          typology.client_id,
          Number(typology.typology_id)
        );
        continue;
      }

      const response = await fetch("/api/typologies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          outlet_id: outletId,
          name: typology.name,
          seats: typology.seats,
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(result?.error || op.errors.createTypology);
      }
      if (!result || typeof result !== "object") {
        throw new Error(op.errors.invalidTypologyResponse);
      }

      const typologyId = Number(result.typology_id);
      if (!Number.isSafeInteger(typologyId) || typologyId <= 0) {
        throw new Error(op.errors.invalidTypologyResponse);
      }

      typologyIdsByDraft.set(typology.client_id, typologyId);
      setDraftTypologies((currentTypologies) =>
        currentTypologies.map((currentTypology) =>
          currentTypology.client_id === typology.client_id
            ? { ...currentTypology, typology_id: typologyId }
            : currentTypology
        )
      );
    }

    let savedRooms = rooms;
    for (const point of activeDraftPoints) {
      let accessPointId = point.access_point_id;

      if (!accessPointId) {
        const typologyId =
          point.typology_id ||
          typologyIdsByDraft.get(point.draft_typology_id);
        if (!typologyId) {
          throw new Error(op.errors.selectTypology);
        }

        const response = await fetch("/api/accessPoints", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            access_point_name: point.access_point_name,
            typology_id: Number(typologyId),
          }),
        });
        const result = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(
            result?.error || op.errors.createAccessPoint
          );
        }
        if (!result || typeof result !== "object") {
          throw new Error(op.errors.invalidAccessPointResponse);
        }

        accessPointId = Number(result.access_point_id);
        if (!Number.isSafeInteger(accessPointId) || accessPointId <= 0) {
          throw new Error(op.errors.invalidAccessPointResponse);
        }

        setDraftAccessPoints((currentPoints) =>
          currentPoints.map((currentPoint) =>
            currentPoint.client_id === point.client_id
              ? { ...currentPoint, access_point_id: accessPointId }
              : currentPoint
          )
        );
        setAccessPointOptions((currentPoints) => [...currentPoints, result]);
      }

      savedRooms = savedRooms.map((room) => ({
        ...room,
        points: room.points.map((roomPoint) =>
          roomPoint.id === `draft:${point.client_id}`
            ? { ...roomPoint, id: accessPointId }
            : roomPoint
        ),
      }));
      setAccessRooms(savedRooms);
    }

    return savedRooms;
  }

  async function handleSubmit(e) {
    e.preventDefault();

    if (form.reservation && form.service_reservation) {
      alert(op.errors.tableAndService);
      setActiveTab("general");
      return;
    }

    if (form.service_reservation && form.takeaway_order) {
      alert(op.errors.serviceAndTakeaway);
      setActiveTab("general");
      return;
    }

    if (
      form.instant_order &&
      (form.reservation ||
        form.service_reservation ||
        form.takeaway_order ||
        form.order)
    ) {
      alert(op.errors.instantOrder);
      setActiveTab("general");
      return;
    }

    if (!form.area_id) {
      alert(op.selectArea);
      setActiveTab("general");
      return;
    }

    if ((form.reservation || form.associate_schedule) && !form.schedule_id) {
      alert(
        form.reservation
          ? op.errors.selectReservationSchedule
          : op.errors.selectSchedule
      );
      setActiveTab(form.reservation ? "tableReservation" : "general");
      return;
    }

    if (form.reservation && reservationItems.length === 0) {
      alert(op.errors.addReservationItem);
      setActiveTab("tableReservation");
      return;
    }

    if (
      form.reservation &&
      reservationItems.some(
        (assignment) =>
          !hasValidPositiveIntegerDuration(assignment.item_duration) ||
          !reservationShifts.some(
            (shift) => shift.shift_index === assignment.shift_index
          )
      )
    ) {
      alert(
        op.errors.itemDurationShift
      );
      setActiveTab("tableReservation");
      return;
    }

    const requiresAccessPoints =
      form.reservation ||
      form.service_reservation ||
      form.order ||
      form.instant_order;
    const hasAssociatedAccessPoints = accessRooms.some(
      (room) => room.points.length > 0
    );

    if (requiresAccessPoints && (!form.access_points || !hasAssociatedAccessPoints)) {
      alert(op.errors.selectAccessPoint);
      setActiveTab(form.access_points ? "accessPoints" : "general");
      return;
    }

    setIsSaving(true);

    let outletCreatedDuringSave = false;
    try {
      let imageUrl = existingImage;

      if (imageFile instanceof File) {
        imageUrl = await uploadImage(imageFile);
      }

      const payload = {
        ...form,
        area_id: Number(form.area_id),
        schedule_id: form.schedule_id ? Number(form.schedule_id) : null,
        reservation_items: form.reservation
          ? reservationItems.map(
              ({
                item_id,
                shift_index,
                item_name1,
                item_price,
                item_vat,
                item_duration,
                reservation,
                takeaway_order,
                cart,
                order,
                checkin,
              }) => ({
                item_id,
                shift_index,
                item_name1,
                item_price,
                item_vat,
                item_duration,
                reservation,
                takeaway_order,
                cart,
                order,
                checkin,
              })
            )
          : [],
        schedule_visible_part: Number(form.schedule_visible_part),
        reservation: Number(form.reservation),
        order: Number(form.order),
        outlet_card_background: imageUrl,
      };

      let savedOutletId = editingId;

      if (!editingId) {
        const response = await fetch("/api/outlets", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          const result = await response.json().catch(() => null);
          if (result?.code === "PLAN_LIMIT_EXCEEDED") {
            setPlanLimitMessage(result.error);
            return;
          }
          throw new Error(result?.error || op.errors.create);
        }
        const createdOutlet = await response.json();
        if (!createdOutlet || typeof createdOutlet !== "object") {
          throw new Error(op.errors.invalidResponse);
        }
        savedOutletId = createdOutlet.outlet_id;
        if (!Number.isSafeInteger(Number(savedOutletId)) || Number(savedOutletId) <= 0) {
          throw new Error(op.errors.invalidResponse);
        }
        savedOutletId = Number(savedOutletId);
        outletCreatedDuringSave = true;
        setEditingId(savedOutletId);
      } else {
        const response = await fetch(`/api/outlets/${editingId}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          const result = await response.json().catch(() => null);
          if (result?.code === "PLAN_LIMIT_EXCEEDED") {
            setPlanLimitMessage(result.error);
            return;
          }
          throw new Error(result?.error || op.errors.save);
        }
      }

      const roomsToSave = form.access_points
        ? await persistDraftAccessPoints(savedOutletId, accessRooms)
        : [];
      const accessPointsResponse = await fetch(
        `/api/accessPoints?outlet_id=${savedOutletId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rooms: roomsToSave,
          }),
        }
      );

      if (!accessPointsResponse.ok) {
        const result = await accessPointsResponse.json().catch(() => null);
        throw new Error(
          result?.error || op.errors.saveAccessPoints
        );
      }

      setShowModal(false);
      setShowAccessPointCreateModal(false);
      setDraftTypologies([]);
      setDraftAccessPoints([]);

      resetImageSelection();

      fetchData();
    } catch (err) {
      console.error(err);
      alert(err.message || op.errors.save);
      if (outletCreatedDuringSave) {
        fetchData().catch((error) => console.error(error));
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function remove(id) {
    try {
      setDeletingId(id);

      const response = await fetch(`/api/outlets/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) throw new Error("Delete failed");

      await fetchData();
    } catch (err) {
      console.error(err);
      alert(op.errors.delete);
    } finally {
      setDeletingId(null);
    }
  }

  async function toggleVisible(outlet) {
    try {
      setVisibilityUpdatingId(outlet.outlet_id);

      const response = await fetch(`/api/outlets/${outlet.outlet_id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ visible: outlet.visible === false }),
      });
      const result = await response.json();

      if (!response.ok) {
        if (result?.code === "PLAN_LIMIT_EXCEEDED") {
          setPlanLimitMessage(result.error);
          return;
        }
        throw new Error(result.error || op.errors.updateStatus);
      }

      await fetchData();
    } catch (error) {
      console.error(error);
      alert(error.message || op.errors.updateStatus);
    } finally {
      setVisibilityUpdatingId(null);
    }
  }

  // ---------------- FILTER ----------------

  const filtered = outlets.filter((o) =>
    languages.some((lang) => {
      const field = `outlet_name${lang.safe_order}`;

      return (o[field] || "")
        .toLowerCase()
        .includes(search.toLowerCase());
    })
  );
  const selectedSchedule = schedules.find(
    (schedule) => Number(schedule.schedule_id) === Number(form.schedule_id)
  );
  const allReservationShifts = getReservationShifts(
    selectedSchedule?.schedule_json
  );
  const selectedScheduleShiftIndexes = Array.isArray(form.schedule_shifts)
    ? form.schedule_shifts
    : allReservationShifts.map(({ shift_index }) => shift_index);
  const reservationShifts = allReservationShifts.filter((shift) =>
    selectedScheduleShiftIndexes.includes(shift.shift_index)
  );
  const selectedAccessPointIds = new Set(
    accessRooms.flatMap((room) => room.points.map((point) => point.id))
  );
  const availableAccessPoints = accessPointOptions.filter(
    (point) =>
      point.outlet_id == null &&
      point.access_point_group_id == null &&
      !selectedAccessPointIds.has(point.access_point_id)
  );
  const selectedAccessRoom = accessRooms[selectedRoomIndex] || {
    id: null,
    name: roomLabel(selectedRoomIndex + 1),
    points: [],
  };

  function getAreaName(id) {
    const cat = areas.find((c) => c.area_id === id);

    return cat?.area_name1 || "—";
  }

  function getTypeLabel(type) {
    if (type === 1) return op.types.info;
    if (type === 2) return op.types.reservation;
    if (type === 3) return op.types.order;

    return "-";
  }

  function buildOutletQrUrl(outlet, accessPointId = "") {
    const params = new URLSearchParams();
    if (outlet.area_id != null) {
      params.set("area_id", outlet.area_id);
    }
    params.set("outlet_id", outlet.outlet_id);
    if (accessPointId) {
      params.set("access_point_id", accessPointId);
    }

    return `${window.location.origin}/homepage?${params.toString()}`;
  }

  async function openOutletQr(outlet) {
    setQrOutlet(outlet);
    setQrAccessPoints([]);
    setQrAccessPointId("");
    setQrUrl(buildOutletQrUrl(outlet));
    setIsLoadingQrAccessPoints(true);

    try {
      setQrAccessPoints(
        (await getOutletAccessRooms(outlet.outlet_id, accessRoomsOptions)).flatMap((room) =>
          room.points.map((point) => ({
            id: point.access_point_id,
            name: point.access_point_name || `${op.point} ${point.access_point_id}`,
            roomName: room.group.access_point_group_name || op.area,
          }))
        )
      );
    } catch (error) {
      console.error(error);
      alert(error.message);
    } finally {
      setIsLoadingQrAccessPoints(false);
    }
  }

  function downloadOutletQr() {
    const canvas = document.getElementById("outlet-qr-code");
    if (!(canvas instanceof HTMLCanvasElement)) return;

    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    const pointSuffix = qrAccessPointId
      ? `-access-point-${qrAccessPointId}`
      : "";
    link.download = `outlet-${qrOutlet?.outlet_id}${pointSuffix}-qrcode.png`;
    link.click();
  }

  return (
    <div className="min-h-screen bg-gray-50">

      <div className="-mx-6 -mt-6">
        <Topbar title="Outlets" />
      </div>

      {/* HEADER */}
      <div className="flex items-center justify-between my-6">

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={op.search}
          className="h-11 w-80 border border-gray-300 rounded-lg px-3 focus:border-red-500 outline-none bg-white"
        />

        <button
          onClick={openCreate}
          disabled={showModal || isSaving}
          className={`h-11 px-5 rounded-lg ${showModal || isSaving ? "bg-gray-300 text-gray-500 cursor-not-allowed" : "bg-red-500 hover:bg-red-600 text-white"}`}
        >
          {`+ ${op.create}`}
        </button>

      </div>

      <p className="mb-3 text-sm text-gray-500">
        {search.trim()
          ? t.geral.reorder.clearSearch
          : isSavingOrder
            ? t.geral.reorder.saving
            : t.geral.reorder.hint}
      </p>

      {/* TABLE */}
      <div className="bg-white border rounded-2xl shadow overflow-hidden">

        <table className="w-full text-sm">

          <thead className="bg-gray-100 text-left text-gray-600">
            <tr>
              <th className="w-10 p-4" aria-label={t.geral.reorder.label} />
              <th className="p-4">ID</th>

              {languages.map((lang) => (
                <th key={lang.lang_id} className="p-4">
                  {lang.lang_name}
                </th>
              ))}

              <th className="p-4">{op.area}</th>
              <th className="p-4">{op.type}</th>
              <th className="p-4">{t.geral.crud.active}</th>
              <th className="p-4 text-right">{t.geral.crud.actions}</th>
            </tr>
          </thead>

          <tbody>
            {filtered.map((outlet) => (
              <tr
                key={outlet.outlet_id}
                className="border-t"
                {...getDropTargetProps(outlet.outlet_id)}
              >
                <td className="px-3 py-4">
                  <button
                    {...getDragHandleProps(outlet.outlet_id)}
                    className="cursor-grab text-gray-400 hover:text-gray-700 disabled:cursor-not-allowed"
                  >
                    <LuGripVertical size={18} aria-hidden="true" />
                  </button>
                </td>

                <td className="p-4">
                  {outlet.outlet_id}
                </td>

                {languages.map((lang) => {
                  const field = `outlet_name${lang.safe_order}`;

                  return (
                    <td key={lang.lang_id} className="p-4">
                      {outlet[field]}
                    </td>
                  );
                })}

                <td className="p-4">
                  {getAreaName(outlet.area_id)}
                </td>

                <td className="p-4">
                  {getTypeLabel(outlet.outlet_type)}
                </td>

                <td className="p-4">
                  <button
                    type="button"
                    onClick={() => toggleVisible(outlet)}
                    disabled={visibilityUpdatingId === outlet.outlet_id}
                    className={`px-3 py-1 rounded-lg text-white ${
                      visibilityUpdatingId === outlet.outlet_id
                        ? "bg-gray-400 cursor-not-allowed"
                        : outlet.visible === false
                          ? "bg-gray-500 hover:bg-gray-600"
                          : "bg-green-600 hover:bg-green-700"
                    }`}
                  >
                    {visibilityUpdatingId === outlet.outlet_id
                      ? t.geral.updating
                      : outlet.visible === false
                        ? t.geral.crud.no
                        : t.geral.crud.yes}
                  </button>
                </td>

                <td className="p-4 flex gap-2 justify-end">

                  <button
                    type="button"
                    onClick={() => openOutletQr(outlet)}
                    className="px-3 py-1 bg-green-500 text-white rounded-lg"
                  >
                    <IoQrCode />
                  </button>

                  <button
                    onClick={() => openEdit(outlet)}
                    className="px-3 py-1 bg-gray-200 rounded-lg"
                  >
                    {t.geral.crud.edit}
                  </button>

                  <button
                    onClick={() => remove(outlet.outlet_id)}
                    disabled={deletingId === outlet.outlet_id}
                    className={`px-3 py-1 rounded-lg ${deletingId === outlet.outlet_id ? "bg-gray-300 text-gray-500 cursor-not-allowed" : "bg-red-500 text-white"}`}
                  >
                    {deletingId === outlet.outlet_id ? t.geral.crud.deleting : t.geral.crud.delete}
                  </button>

                </td>

              </tr>
            ))}
          </tbody>

        </table>

      </div>

      {/* CREATE / EDIT MODAL */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">

          <form
            onSubmit={handleSubmit}
            className={`bg-white rounded-2xl ${activeTab === "general" ? "w-[min(480px,calc(100vw-2rem))]" : "w-[min(450px,calc(100vw-2rem))]"} max-h-[90vh] overflow-hidden flex flex-col`}
          >
            <div className="min-h-0 overflow-y-auto p-6 flex flex-col gap-3">

            <h2 className="text-lg font-semibold">
              {editingId ? op.edit : op.create}
            </h2>

            <div className="flex border-b">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "general"}
                onClick={() => setActiveTab("general")}
                className={`px-4 py-2 text-sm font-medium border-b-2 ${activeTab === "general" ? "border-red-500 text-red-600" : "border-transparent text-gray-500"}`}
              >
                {op.tabs.general}
              </button>
              {form.reservation && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "tableReservation"}
                  onClick={() => setActiveTab("tableReservation")}
                  className={`px-4 py-2 text-sm font-medium border-b-2 ${activeTab === "tableReservation" ? "border-red-500 text-red-600" : "border-transparent text-gray-500"}`}
                >
                  {op.tabs.tableReservation}
                </button>
              )}
              {form.access_points && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "accessPoints"}
                  onClick={() => setActiveTab("accessPoints")}
                  className={`px-4 py-2 text-sm font-medium border-b-2 ${activeTab === "accessPoints" ? "border-red-500 text-red-600" : "border-transparent text-gray-500"}`}
                >
                  {op.tabs.accessPoints}
                </button>
              )}
            </div>

            {activeTab === "general" ? (
              <>
                {languages.map((lang) => {
                  const field = `outlet_name${lang.safe_order}`;

                  return (
                    <div key={lang.lang_id} className="flex flex-col gap-0">
                      <label className="text-xs text-gray-500 font-bold">
                        {`${t.geral.crud.name} (${lang.lang_name})`}
                      </label>
                      <input
                        name={field}
                        value={form[field] || ""}
                        onChange={handleChange}
                        placeholder={lang.lang_name}
                        className="h-10 border rounded-lg px-3"
                      />
                    </div>
                  );
                })}

                <div className="flex flex-col gap-0">
                  <label className="text-xs text-gray-500 font-bold">
                    {op.area}
                  </label>

                  <select
                    name="area_id"
                    value={form.area_id}
                    onChange={handleChange}
                    className="h-10 border rounded-lg px-2"
                    required
                  >
                    <option value="">{op.selectArea}</option>

                    {areas.map((a) => (
                      <option key={a.area_id} value={a.area_id}>
                        {a.area_name1}
                      </option>
                    ))}
                  </select>
                </div>

                {form.associate_schedule && (
                  <>
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1">
                          <label htmlFor="general_schedule_id" className="text-xs text-gray-500 font-bold">
                            {op.linkedSchedule}
                          </label>
                          <ScheduleInfo
                            schedule={selectedSchedule}
                            selectedShiftIndexes={selectedScheduleShiftIndexes}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setScheduleDraft(createEmptyScheduleDraft());
                            setShowCreateScheduleModal(true);
                          }}
                          className="shrink-0 rounded-lg bg-red-50 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-100"
                        >
                          {`+ ${sc.create}`}
                        </button>
                      </div>
                      <select
                        id="general_schedule_id"
                        name="schedule_id"
                        value={form.schedule_id}
                        onChange={handleChange}
                        required={form.associate_schedule || form.reservation}
                        className="h-10 border rounded-lg px-2"
                      >
                        <option value="">{op.selectSchedule}</option>
                        {schedules.map((schedule) => (
                          <option key={schedule.schedule_id} value={schedule.schedule_id}>
                            {getScheduleName(schedule, op.schedule)}
                          </option>
                        ))}
                      </select>
                      <ScheduleShiftSelector
                        idPrefix="general-schedule-shift"
                        shifts={allReservationShifts}
                        selectedShiftIndexes={selectedScheduleShiftIndexes}
                        onChange={(schedule_shifts) =>
                          setForm((current) => ({
                            ...current,
                            schedule_shifts,
                          }))
                        }
                      />
                    </div>
                    <label className="flex items-center gap-2 text-sm text-gray-700">
                      <input
                        type="checkbox"
                        name="schedule_visible"
                        checked={Boolean(form.schedule_visible)}
                        onChange={handleSettingChange}
                        className="h-4 w-4 accent-red-500"
                      />
                      {op.scheduleVisible}
                    </label>
                    {form.schedule_visible && (
                      <div className="flex flex-col gap-1">
                        <label htmlFor="general_schedule_visible_part" className="text-xs text-gray-500 font-bold">
                          {op.scheduleVisiblePart}
                        </label>
                        <select
                          id="general_schedule_visible_part"
                          name="schedule_visible_part"
                          value={form.schedule_visible_part}
                          onChange={handleChange}
                          className="h-10 border rounded-lg px-2"
                        >
                          <option value={0}>{op.visiblePart.start}</option>
                          <option value={1}>{op.visiblePart.end}</option>
                          <option value={2}>{op.visiblePart.both}</option>
                        </select>
                      </div>
                    )}
                  </>
                )}

                <h3 className="text-sm text-gray-600 font-semibold">{op.settings}</h3>

                <div className="grid gap-2">
                  {[
                    ["associate_schedule", op.options.associate_schedule],
                    ["access_points", op.options.access_points],
                    ["reservation", op.options.reservation],
                    ["service_reservation", op.options.service_reservation],
                    ["takeaway_order", op.options.takeaway_order],
                    ["order", op.options.order],
                    ["instant_order", op.options.instant_order],
                  ].map(([name, label]) => (
                    <label key={name} className="flex items-center gap-2 text-sm text-gray-700">
                      <input
                        type="checkbox"
                        name={name}
                        checked={Boolean(form[name])}
                        onChange={handleSettingChange}
                        disabled={
                          name === "access_points" &&
                          form.access_points &&
                          (form.reservation ||
                            form.service_reservation ||
                            form.order ||
                            form.instant_order)
                        }
                        className="h-4 w-4 accent-red-500"
                      />
                      {label}
                    </label>
                  ))}
                </div>

                <div className="flex flex-col gap-3">
                  <p className="text-sm font-medium text-gray-700">
                    {op.image}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-gray-300 px-3 text-sm text-gray-700 transition hover:bg-gray-50">
                      <LuUpload aria-hidden="true" className="h-4 w-4" />
                      {ip.upload}
                      <input
                        type="file"
                        accept=".png,.jpg,.jpeg,.webp,image/*"
                        className="sr-only"
                        onChange={(event) => {
                          selectUploadedImage(event.target.files?.[0]);
                          event.target.value = "";
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={openImageLibrary}
                      className="inline-flex h-10 items-center gap-2 rounded-lg border border-gray-300 px-3 text-sm text-gray-700 transition hover:bg-gray-50"
                    >
                      <LuImage aria-hidden="true" className="h-4 w-4" />
                      {ip.chooseFromLibrary}
                    </button>
                  </div>
                  <p className="text-xs text-gray-500">
                    {ip.formats}
                  </p>

                  {imagePreview && (
                    <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-xl border bg-gray-50">
                      <Image
                        src={imagePreview}
                        alt={op.imagePreview}
                        width={800}
                        height={450}
                        unoptimized
                        className="absolute inset-0 h-full w-full object-contain"
                      />
                      <button
                        type="button"
                        onClick={resetImageSelection}
                        aria-label={ip.removeSelected}
                        className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-red-600 text-white shadow-lg transition hover:bg-red-700"
                      >
                        ✕
                      </button>
                      <div className="absolute bottom-0 left-0 right-0 bg-black/50 px-3 py-2 text-xs text-white">
                        {ip.selected}
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : activeTab === "tableReservation" ? (
              <div className="flex flex-col gap-3">
                <h3 className="text-sm text-gray-600 font-semibold">{op.tableReservationSettings}</h3>
                <label className="flex items-start gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    name="combine_tables"
                    checked={Boolean(form.combine_tables)}
                    onChange={handleSettingChange}
                    className="mt-0.5 h-4 w-4 accent-red-500"
                  />
                  <span>
                    <span className="block font-medium">{op.allowJoinTables}</span>
                    <span className="block text-xs text-gray-500">
                      {op.joinTablesHint}
                    </span>
                  </span>
                </label>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="reservation_item_to_add"
                    className="text-xs text-gray-500 font-bold"
                  >
                    {op.addReservationItem}
                  </label>
                  <div className="flex gap-2">
                    <select
                      id="reservation_item_to_add"
                      value={reservationItemToAddId}
                      onChange={(event) =>
                        setReservationItemToAddId(event.target.value)
                      }
                      disabled={!form.reservation || reservationShifts.length === 0}
                      className="h-10 min-w-0 flex-1 rounded-lg border px-2 disabled:bg-gray-100"
                    >
                      <option value="">{op.selectItem}</option>
                      {tableReservationItems
                        .map((item) => (
                          <option key={item.item_id} value={item.item_id}>
                            {item.item_name1 || `Item ${item.item_id}`}
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      onClick={addReservationItem}
                      disabled={
                        !form.reservation ||
                        !reservationItemToAddId ||
                        reservationShifts.length === 0
                      }
                      className="h-10 shrink-0 rounded-lg bg-red-500 px-4 text-sm font-medium text-white hover:bg-red-600 disabled:cursor-not-allowed disabled:bg-gray-300"
                    >
                      {op.add}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCreatingReservationItem(true)}
                      disabled={!form.reservation || reservationShifts.length === 0}
                      className="h-10 shrink-0 whitespace-nowrap rounded-lg border border-red-300 px-3 text-sm font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {`+ ${t.geral.crud.create}`}
                    </button>
                  </div>
                  {tableReservationItems.length === 0 && (
                    <p className="text-xs text-amber-700">
                      {op.noReservationItems}
                    </p>
                  )}
                  {reservationShifts.length === 0 && (
                    <p className="text-xs text-amber-700">
                      {op.selectScheduleWithShifts}
                    </p>
                  )}
                  {reservationItems.length > 0 && (
                    <div className="mt-1 flex flex-col gap-2">
                      {reservationItems.map((assignment, assignmentIndex) => {
                        const item = assignment;
                        const needsDuration = !hasValidPositiveIntegerDuration(
                          item?.item_duration
                        );
                        const shift = reservationShifts.find(
                          (candidate) =>
                            candidate.shift_index === assignment.shift_index
                        );

                        return (
                          <div
                            key={
                              assignment.outlet_reservation_item_id ??
                              assignment.client_id ??
                              `${assignment.item_id}-${assignmentIndex}`
                            }
                            className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-gray-800">
                                {item?.item_name1 || `Item ${assignment.item_id}`}
                              </p>
                              <p className="text-xs text-gray-500">
                                {shift?.label ? translateShiftLabel(shift.label, op.shiftN) : op.shiftUndefined}
                                {!needsDuration
                                  ? ` · ${item.item_duration} min`
                                  : ` · ${op.durationUndefined}`}
                              </p>
                            </div>
                            <div className="flex shrink-0 gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingReservationItem({
                                    item: {
                                      ...item,
                                      item_type: "Reserva de mesa",
                                    },
                                    assignmentIndex,
                                  })
                                }
                                disabled={!form.reservation}
                                aria-label={`${t.geral.crud.edit} ${item?.item_name1 || op.item}`}
                                className={`rounded-lg border px-3 py-1.5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50 ${
                                  needsDuration
                                    ? "border-red-500 bg-red-500 text-white hover:bg-red-600"
                                    : "border-gray-300 bg-white text-gray-700 hover:bg-gray-100"
                                }`}
                              >
                                <span aria-hidden="true"><FaPencilAlt size={12} /></span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setReservationItems((currentItems) =>
                                    currentItems.filter(
                                      (_, index) =>
                                        index !== assignmentIndex
                                    )
                                  )
                                }
                                disabled={!form.reservation}
                                aria-label={`${op.remove} ${item?.item_name1 || op.item}`}
                                className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <span aria-hidden="true">×</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-1">
                    <label htmlFor="reservation_schedule_id" className="text-xs text-gray-500 font-bold">
                      {op.schedule}
                    </label>
                    <ScheduleInfo
                      schedule={selectedSchedule}
                      selectedShiftIndexes={selectedScheduleShiftIndexes}
                    />
                  </div>
                  <select
                    id="reservation_schedule_id"
                    name="schedule_id"
                    value={form.schedule_id}
                    onChange={handleChange}
                    required={form.reservation || form.associate_schedule}
                    className="h-10 border rounded-lg px-2"
                  >
                    <option value="">{op.selectSchedule}</option>
                    {schedules.map((schedule) => (
                      <option key={schedule.schedule_id} value={schedule.schedule_id}>
                        {getScheduleName(schedule, op.schedule)}
                      </option>
                    ))}
                  </select>
                  <ScheduleShiftSelector
                    idPrefix="reservation-schedule-shift"
                    shifts={allReservationShifts}
                    selectedShiftIndexes={selectedScheduleShiftIndexes}
                    onChange={(schedule_shifts) =>
                      setForm((current) => ({
                        ...current,
                        schedule_shifts,
                      }))
                    }
                  />
                </div>
                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    name="schedule_visible"
                    checked={Boolean(form.schedule_visible)}
                    onChange={handleSettingChange}
                    className="h-4 w-4 accent-red-500"
                  />
                  {op.scheduleVisible}
                </label>
                {form.schedule_visible && (
                  <div className="flex flex-col gap-1">
                    <label htmlFor="reservation_schedule_visible_part" className="text-xs text-gray-500 font-bold">
                      {op.scheduleVisiblePart}
                    </label>
                    <select
                      id="reservation_schedule_visible_part"
                      name="schedule_visible_part"
                      value={form.schedule_visible_part}
                      onChange={handleChange}
                      className="h-10 border rounded-lg px-2"
                    >
                      <option value={0}>{op.visiblePart.start}</option>
                      <option value={1}>{op.visiblePart.end}</option>
                      <option value={2}>{op.visiblePart.both}</option>
                    </select>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <h3 className="text-sm text-gray-600 font-semibold">{op.accessPointSettings}</h3>
                <div className="flex flex-wrap items-center gap-2">
                  {accessRooms.map((room, index) => (
                    <button
                      key={room.id ?? `new-room-${index}`}
                      type="button"
                      onClick={() => {
                        setSelectedRoomIndex(index);
                        setIsEditingRoomName(false);
                        setAccessPointId("");
                      }}
                      aria-pressed={selectedRoomIndex === index}
                      className={`rounded-lg border px-3 py-2 text-sm ${
                        selectedRoomIndex === index
                          ? "border-red-500 bg-red-50 font-semibold text-red-600"
                          : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                      }`}
                    >
                      {room.name || roomLabel(index + 1)}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={addSpatialArea}
                    className="rounded-lg border border-dashed border-gray-400 px-3 py-2 text-sm text-gray-600 hover:border-red-500 hover:text-red-600"
                  >
                    {`+ ${op.addRoom}`}
                  </button>
                </div>
                <div className="rounded-xl border border-gray-300 bg-slate-50 p-4">
                  <div className="mb-4 flex items-center justify-between">
                    {isEditingRoomName ? (
                      <input
                        value={selectedAccessRoom.name}
                        onChange={(event) =>
                          updateSelectedRoom((room) => ({
                            ...room,
                            name: event.target.value,
                          }))
                        }
                        onBlur={() => setIsEditingRoomName(false)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            setIsEditingRoomName(false);
                          }
                        }}
                        autoFocus
                        maxLength={150}
                        aria-label={op.roomName}
                        className="h-9 rounded-lg border px-3 font-semibold"
                      />
                    ) : (
                      <h4 className="font-semibold text-gray-800">
                        {selectedAccessRoom.name || roomLabel(selectedRoomIndex + 1)}
                      </h4>
                    )}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setIsEditingRoomName((editing) => !editing)}
                        aria-label={op.editRoomName}
                        title={op.editRoomName}
                        className="rounded-lg p-2 text-gray-600 hover:bg-white hover:text-red-600"
                      >
                        <FaPencilAlt size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={removeSpatialArea}
                        disabled={accessRooms.length <= 1}
                        aria-label={`${op.deleteRoom} ${
                          selectedAccessRoom.name || roomLabel(selectedRoomIndex + 1)
                        }`}
                        title={
                          accessRooms.length <= 1
                            ? op.keepOneRoom
                            : op.deleteRoom
                        }
                        className="rounded-lg border border-red-200 px-3 py-2 text-sm text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <FaTrashAlt size={15} />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <select
                      value={accessPointId}
                      onChange={(event) => setAccessPointId(event.target.value)}
                      className="h-10 min-w-0 flex-1 rounded-lg border bg-white px-3"
                    >
                      <option value="">{op.selectAccessPoint}</option>
                      {availableAccessPoints.map((point) => (
                        <option
                          key={point.access_point_id}
                          value={point.access_point_id}
                        >
                          {point.access_point_name ||
                            `${op.point} ${point.access_point_id}`}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={addAccessPoint}
                      disabled={!accessPointId}
                      className="shrink-0 rounded-lg bg-red-500 px-2.5 text-sm text-white hover:bg-red-600 disabled:cursor-not-allowed disabled:bg-gray-300"
                    >
                      {`+ ${op.addPoint}`}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAccessPointCreateModal(true)}
                      className="shrink-0 rounded-lg border border-red-500 px-3 text-sm text-red-600 hover:bg-red-50"
                    >
                      {`+ ${op.createPoint}`}
                    </button>
                  </div>

                  {availableAccessPoints.length === 0 &&
                    selectedAccessRoom.points.length === 0 && (
                    <p className="mt-2 text-sm text-amber-700">
                      {op.noPoints}
                    </p>
                  )}

                  <div className="mt-4 min-h-48 overflow-hidden rounded-lg border border-slate-300 bg-white">
                    {selectedAccessRoom.points.length ? (
                      <ul className="divide-y divide-slate-200">
                        {selectedAccessRoom.points.map((point, index) => (
                          <li
                            key={point.id}
                            className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-gray-700"
                          >
                            <span className="flex items-center gap-2">
                              <span aria-hidden="true" className="text-red-500">●</span>
                              {point.name}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateSelectedRoom((room) => ({
                                  ...room,
                                  points: room.points.filter(
                                    (_, pointIndex) => pointIndex !== index
                                  ),
                                }))
                              }
                              aria-label={`${op.remove} ${point.name}`}
                              className="ml-1 text-gray-400 hover:text-red-600"
                            >
                              ×
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div className="flex min-h-40 items-center justify-center text-sm text-gray-400">
                        {op.selectPointsForRoom}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
            </div>

            <div className="flex justify-end gap-2 shrink-0 px-6 pb-6">

              <button
                type="button"
                onClick={closeOutletModal}
                disabled={isSaving}
                className={`px-4 py-2 rounded-lg ${isSaving ? "bg-gray-300 text-gray-500 cursor-not-allowed" : "bg-gray-200"}`}
              >
                {t.geral.buttons.cancel}
              </button>

              <button
                type="submit"
                disabled={isSaving}
                className={`px-4 py-2 rounded-lg ${isSaving ? "bg-gray-300 text-gray-500 cursor-not-allowed" : "bg-red-500 text-white"}`}
              >
                {isSaving ? t.geral.buttons.saving : t.geral.crud.save}
              </button>

            </div>

          </form>

        </div>
      )}

      {showImageLibrary && showModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="outlet-image-library-title"
            className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between gap-4 border-b border-gray-200 px-5 py-4">
              <div>
                <h2
                  id="outlet-image-library-title"
                  className="text-lg font-semibold text-gray-900"
                >
                  {ip.title}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  {op.pickerHint}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={openImageLibrary}
                  disabled={isLoadingImageLibrary}
                  aria-label={ip.refresh}
                  className="rounded-lg p-2 text-gray-600 transition hover:bg-gray-100 disabled:opacity-50"
                >
                  <LuRefreshCw
                    aria-hidden="true"
                    className={`h-5 w-5 ${isLoadingImageLibrary ? "animate-spin" : ""}`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => setShowImageLibrary(false)}
                  aria-label={ip.close}
                  className="rounded-lg p-2 text-gray-600 transition hover:bg-gray-100"
                >
                  <LuX aria-hidden="true" className="h-5 w-5" />
                </button>
              </div>
            </header>

            <div className="min-h-0 overflow-y-auto p-5">
              <input
                type="search"
                value={imageLibrarySearch}
                onChange={(event) => setImageLibrarySearch(event.target.value)}
                placeholder={ip.search}
                className="mb-4 h-10 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-red-500"
              />

              {imageLibraryError ? (
                <p role="alert" className="py-12 text-center text-sm text-red-600">
                  {imageLibraryError}
                </p>
              ) : isLoadingImageLibrary ? (
                <p className="py-12 text-center text-sm text-gray-500">
                  {t.backend.imageLibrary.loading}
                </p>
              ) : imageLibrary.length === 0 ? (
                <p className="py-12 text-center text-sm text-gray-500">
                  {ip.empty}
                </p>
              ) : filteredLibraryImages.length === 0 ? (
                <p className="py-12 text-center text-sm text-gray-500">
                  {ip.noMatch}
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {filteredLibraryImages.map((image) => (
                    <button
                      key={image.key}
                      type="button"
                      onClick={() => selectLibraryImage(image)}
                      title={image.key}
                      className="overflow-hidden rounded-lg border border-gray-200 bg-white text-left transition hover:border-red-400 hover:ring-2 hover:ring-red-100 focus:outline-none focus:ring-2 focus:ring-red-400"
                    >
                      <Image
                        src={image.url}
                        alt={image.key.split("/").pop() || image.key}
                        width={320}
                        height={220}
                        unoptimized
                        className="h-36 w-full bg-gray-50 object-contain"
                      />
                      <span className="block truncate border-t border-gray-100 px-3 py-2 text-sm text-gray-700">
                        {image.key.split("/").pop() || image.key}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* CONTENT MODAL */}
      {showContentModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">

          <div className="bg-white w-[90vw] h-[85vh] rounded-2xl p-6 flex flex-col">

            <h2 className="text-xl font-semibold mb-4">
              {t.backend.content.title} - {selectedSub?.outlet_name1}
            </h2>

            <div className="flex-1 overflow-hidden">
              <Editor
                value={editorContent}
                onChange={setEditorContent}
                outletId={editingId}
              />
            </div>

            <div className="flex justify-end gap-2 mt-4">

              <button
                onClick={() => setShowContentModal(false)}
                className="px-4 py-2 bg-gray-200 rounded-lg"
              >
                {t.geral.buttons.close}
              </button>

              <button
                onClick={saveContent}
                className="px-4 py-2 bg-red-500 text-white rounded-lg"
              >
                {t.geral.crud.save}
              </button>

            </div>

          </div>

        </div>
      )}

      {qrOutlet && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 text-center shadow-xl">
            <h2 className="text-xl font-semibold">
              QR Code - {qrOutlet.outlet_name1 || `Outlet ${qrOutlet.outlet_id}`}
            </h2>

            <div className="mt-4 text-left">
              <label
                htmlFor="outlet-qr-access-point"
                className="mb-1 block text-sm font-medium text-gray-700"
              >
                {op.qrAccessPoint}
              </label>
              <select
                id="outlet-qr-access-point"
                value={qrAccessPointId}
                onChange={(event) => {
                  const accessPointId = event.target.value;
                  setQrAccessPointId(accessPointId);
                  setQrUrl(buildOutletQrUrl(qrOutlet, accessPointId));
                }}
                disabled={isLoadingQrAccessPoints}
                className="h-10 w-full rounded-lg border px-3 disabled:bg-gray-100"
              >
                <option value="">
                  {isLoadingQrAccessPoints
                    ? op.loadingAccessPoints
                    : op.qrGeneral}
                </option>
                {qrAccessPoints.map((point) => (
                  <option key={point.id} value={point.id}>
                    {point.name}
                  </option>
                ))}
              </select>
            </div>

            <p className="mt-2 break-all text-sm text-gray-500">{qrUrl}</p>

            <div className="my-6 flex justify-center">
              <QRCodeCanvas
                id="outlet-qr-code"
                value={qrUrl}
                size={240}
                level="H"
                includeMargin
              />
            </div>

            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={() => setQrOutlet(null)}
                className="rounded-lg bg-gray-200 px-4 py-2"
              >
                {t.geral.buttons.close}
              </button>
              <button
                type="button"
                onClick={downloadOutletQr}
                className="rounded-lg bg-red-500 px-4 py-2 text-white"
              >
                {t.backend.content.downloadQr}
              </button>
            </div>
          </div>
        </div>
      )}

      {editingReservationItem && (
        <ItemModal
          key={`${editingReservationItem.item.outlet_item_id}-${editingReservationItem.assignmentIndex}`}
          item={editingReservationItem.item}
          reservationAssignment
          shiftOptions={reservationShifts}
          initialShiftIndex={
            reservationItems[editingReservationItem.assignmentIndex]
              ?.shift_index ?? reservationShifts[0]?.shift_index
          }
          onClose={() => setEditingReservationItem(null)}
          onSaved={(item, shiftIndex) =>
            handleReservationItemSaved(
              item,
              shiftIndex,
              editingReservationItem.assignmentIndex
            )
          }
        />
      )}
      {creatingReservationItem && (
        <ItemModal
          key="new-table-reservation-item"
          item={{
            item_type: "Reserva de mesa",
            item_name1: "",
            item_price: "",
            item_vat: "",
            item_duration: "",
            reservation: true,
          }}
          reservationAssignment
          isNew
          shiftOptions={reservationShifts}
          initialShiftIndex={reservationShifts[0]?.shift_index ?? 0}
          onClose={() => setCreatingReservationItem(false)}
          onSaved={handleReservationItemCreated}
        />
      )}
      {showAccessPointCreateModal && (
        <CreateOutletAccessPointModal
          existingTypologies={typologies.filter(
            (typology) =>
              editingId != null &&
              Number(typology.outlet_id) === Number(editingId)
          )}
          draftTypologies={draftTypologies}
          onClose={() => setShowAccessPointCreateModal(false)}
          onCreate={addDraftAccessPoint}
        />
      )}
      {showCreateScheduleModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4">
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b p-5">
              <h2 className="text-lg font-semibold">{sc.create}</h2>
              <button
                type="button"
                onClick={() => setShowCreateScheduleModal(false)}
                disabled={isCreatingSchedule}
                className="text-gray-400 hover:text-gray-600"
                aria-label={t.geral.buttons.close}
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={handleCreateSchedule}
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="flex-1 space-y-5 overflow-y-auto p-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="outlet-new-schedule-name"
                      className="text-sm font-semibold text-gray-600"
                    >
                      {sc.name}
                    </label>
                    <input
                      id="outlet-new-schedule-name"
                      value={scheduleDraft.name}
                      onChange={(event) =>
                        setScheduleDraft((current) => ({
                          ...current,
                          name: event.target.value,
                        }))
                      }
                      required
                      maxLength={100}
                      placeholder={sc.namePlaceholder}
                      className="h-11 rounded-lg border border-gray-300 px-3 outline-none focus:border-red-500"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="outlet-new-schedule-duration"
                      className="text-sm font-semibold text-gray-600"
                    >
                      {sc.slotDuration}
                    </label>
                    <select
                      id="outlet-new-schedule-duration"
                      value={scheduleDraft.slotDuration}
                      onChange={(event) =>
                        setScheduleDraft((current) => ({
                          ...current,
                          slotDuration: Number(event.target.value),
                        }))
                      }
                      className="h-11 rounded-lg border border-gray-300 px-3 outline-none focus:border-red-500"
                    >
                      {Array.from({ length: 8 }, (_, index) =>
                        15 * (index + 1)
                      ).map((duration) => (
                        <option key={duration} value={duration}>
                          {duration} min
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {scheduleDays.map(({ key, label }) => (
                  <section
                    key={key}
                    className="border-t border-gray-200 pt-4 first:border-t-0 first:pt-0"
                  >
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <h3 className="font-semibold text-gray-800">{label}</h3>
                      <div className="flex flex-wrap gap-2">
                        {key === SCHEDULE_DAYS[0].key && (
                          <button
                            type="button"
                            onClick={() => setShowBulkReplicateModal(true)}
                            className="rounded-lg bg-gray-100 px-3 py-2 text-sm text-gray-700 hover:bg-gray-200"
                          >
                            {sc.bulkReplicate}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => addScheduleDraftTime(key)}
                          className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-100"
                        >
                          {`+ ${sc.addTime}`}
                        </button>
                      </div>
                    </div>

                    {scheduleDraft.days[key].length === 0 ? (
                      <p className="text-sm text-gray-500">
                        {sc.noTimes}
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {scheduleDraft.days[key].map((time, timeIndex, times) => {
                          const previousEnds = times
                            .slice(0, timeIndex)
                            .map(({ end }) => getScheduleMinutes(end))
                            .filter((end) => end !== null);
                          const nextStarts = times
                            .slice(timeIndex + 1)
                            .map(({ start }) => getScheduleMinutes(start))
                            .filter((start) => start !== null);
                          const earliestNextStart =
                            nextStarts.length > 0 ? Math.min(...nextStarts) : null;
                          const latestPreviousEnd =
                            previousEnds.length > 0 ? Math.max(...previousEnds) : null;
                          const startOptions = getScheduleTimeOptions(
                            scheduleDraft.slotDuration,
                            false,
                            time.start
                          ).filter((option) => {
                            const minutes = getScheduleMinutes(option);
                            return (
                              previousEnds.every((end) => minutes >= end) &&
                              (earliestNextStart === null ||
                                minutes < earliestNextStart) &&
                              (getScheduleMinutes(time.end) === null ||
                                minutes < getScheduleMinutes(time.end))
                            );
                          });
                          const endOptions = getScheduleTimeOptions(
                            scheduleDraft.slotDuration,
                            true,
                            time.end
                          ).filter((option) => {
                            const minutes = getScheduleMinutes(option);
                            return (
                              (latestPreviousEnd === null ||
                                minutes >= latestPreviousEnd) &&
                              (getScheduleMinutes(time.start) === null ||
                                minutes > getScheduleMinutes(time.start)) &&
                              (earliestNextStart === null ||
                                minutes <= earliestNextStart)
                            );
                          });

                          return (
                            <div
                              key={`${key}-${timeIndex}`}
                              className="grid grid-cols-1 items-center gap-2 rounded-lg border border-gray-200 p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_minmax(0,1fr)_auto]"
                            >
                              <input
                                aria-label={`${sc.shiftName}, ${label}`}
                                value={time.name}
                                onChange={(event) =>
                                  updateScheduleDraftTime(
                                    key,
                                    timeIndex,
                                    "name",
                                    event.target.value
                                  )
                                }
                                maxLength={100}
                                placeholder={sc.shiftName}
                                className="h-10 min-w-0 rounded-lg border border-gray-300 px-3 outline-none focus:border-red-500"
                              />
                              <select
                                aria-label={`${sc.startTime}, ${label}`}
                                value={time.start}
                                onChange={(event) =>
                                  updateScheduleDraftTime(
                                    key,
                                    timeIndex,
                                    "start",
                                    event.target.value
                                  )
                                }
                                required
                                className="h-10 min-w-0 rounded-lg border border-gray-300 px-3 outline-none focus:border-red-500"
                              >
                                <option value="">{sc.start}</option>
                                {startOptions.map((option) => (
                                  <option key={option} value={option}>
                                    {option}
                                  </option>
                                ))}
                              </select>
                              <span className="text-sm text-gray-500">{op.until}</span>
                              <select
                                aria-label={`${sc.endTime}, ${label}`}
                                value={time.end}
                                onChange={(event) =>
                                  updateScheduleDraftTime(
                                    key,
                                    timeIndex,
                                    "end",
                                    event.target.value
                                  )
                                }
                                required
                                className="h-10 min-w-0 rounded-lg border border-gray-300 px-3 outline-none focus:border-red-500"
                              >
                                <option value="">{sc.end}</option>
                                {endOptions.map((option) => (
                                  <option key={option} value={option}>
                                    {option}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() =>
                                  updateScheduleDraftDay(key, (current) =>
                                    current.filter(
                                      (_, index) => index !== timeIndex
                                    )
                                  )
                                }
                                className="h-10 rounded-lg px-3 text-red-600 hover:bg-red-50"
                                aria-label={sc.removeTime.replace("{index}", timeIndex + 1).replace("{day}", label)}
                              >
                                ✕
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                ))}
              </div>

              <div className="flex justify-end gap-2 border-t p-5">
                <button
                  type="button"
                  onClick={() => setShowCreateScheduleModal(false)}
                  disabled={isCreatingSchedule}
                  className="rounded-lg bg-gray-200 px-4 py-2 hover:bg-gray-300 disabled:opacity-50"
                >
                  {t.geral.buttons.cancel}
                </button>
                <button
                  type="submit"
                  disabled={isCreatingSchedule}
                  className="rounded-lg bg-red-500 px-4 py-2 text-white hover:bg-red-600 disabled:cursor-not-allowed disabled:bg-gray-300"
                >
                  {isCreatingSchedule ? t.geral.crud.creating : op.createAndLink}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {showCreateScheduleModal && showBulkReplicateModal && (
        <BulkReplicateModal
          days={scheduleDays}
          onClose={() => setShowBulkReplicateModal(false)}
          onConfirm={replicateScheduleDraftToDays}
        />
      )}

      <PlanLimitModal
        message={planLimitMessage}
        onClose={() => setPlanLimitMessage("")}
      />

    </div>
  );
}