import { Component, EventEmitter, HostListener, Output, ElementRef, inject, input, model } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GhoIcon } from '../ui/icon';
import { GhoCalendar } from '../ui/calendar';

/** Day stepper with a calendar dropdown. Emits 'MM/dd/yyyy'. */
@Component({
  selector: 'gho-date-picker',
  standalone: true,
  imports: [CommonModule, GhoIcon, GhoCalendar],
  templateUrl: './gho-date-picker.html',
  styleUrls: ['./gho-date-picker.css'],
})
export class GhoDatePickerComponent {
  private el = inject(ElementRef<HTMLElement>);
  readonly selectedDate = model<Date>(new Date());
  @Output() dateChange = new EventEmitter<string>();

  isOpen = false;
  currentMonth = new Date();
  weekDays = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

  get displayDate() {
    return this.formatDisplayDate(this.selectedDate());
  }

  get isToday(): boolean {
    return new Date().toDateString() === new Date(this.selectedDate()).toDateString();
  }

  toggleCalendar() {
    this.isOpen = !this.isOpen;
    this.currentMonth = new Date(this.selectedDate());
  }

  previousDay() {
    const date = new Date(this.selectedDate());
    date.setDate(date.getDate() - 1);
    this.selectDate(date);
  }

  nextDay() {
    const date = new Date(this.selectedDate());
    date.setDate(date.getDate() + 1);
    this.selectDate(date);
  }

  goToday() {
    const t = new Date();
    this.selectDate(new Date(t.getFullYear(), t.getMonth(), t.getDate()));
  }

  /** Kept for callers that used it; the calendar panel now builds its own grid. */
  get calendarDays() {
    const year = this.currentMonth.getFullYear();
    const month = this.currentMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const days: (Date | null)[] = [];
    for (let i = 0; i < firstDay; i++) days.push(null);
    for (let i = 1; i <= totalDays; i++) days.push(new Date(year, month, i));
    return days;
  }

  changeMonth(value: number) {
    this.currentMonth = new Date(this.currentMonth.getFullYear(), this.currentMonth.getMonth() + value, 1);
  }

  selectDate(date: Date) {
    this.selectedDate.set(date);
    this.dateChange.emit(this.formatApiDate(date));
    this.isOpen = false;
  }

  isSelected(date: Date) {
    return date && date.toDateString() === this.selectedDate().toDateString();
  }

  formatDisplayDate(date: Date): string {
    const d = new Date(date);
    const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
    const monthName = d.toLocaleDateString('en-US', { month: 'short' });
    return `${dayName}, ${monthName} ${d.getDate()}, ${d.getFullYear()}`;
  }

  formatApiDate(date: Date): string {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${month}/${day}/${date.getFullYear()}`;
  }

  @HostListener('document:click', ['$event'])
  clickOutside(event: MouseEvent) {
    if (!this.el.nativeElement.contains(event.target as Node)) this.isOpen = false;
  }

  @HostListener('keydown.escape')
  onEsc() {
    this.isOpen = false;
  }
}
