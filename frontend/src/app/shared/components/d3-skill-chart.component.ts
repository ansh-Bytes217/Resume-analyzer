import { Component, ElementRef, Input, OnChanges, OnDestroy, ViewChild } from '@angular/core';
import * as d3 from 'd3';

export interface D3BarDatum {
  label: string;
  value: number;
  secondary?: string;
}

@Component({
  selector: 'app-d3-skill-chart',
  standalone: true,
  template: `
    <figure class="d3-figure">
      <div #chartContainer class="d3-host"></div>
      <figcaption class="hint">{{ caption }}</figcaption>
    </figure>
  `,
  styles: [
    `
      .d3-figure {
        margin: 0;
      }
      .d3-host {
        width: 100%;
        min-height: 220px;
      }
    `,
  ],
})
export class D3SkillChartComponent implements OnChanges, OnDestroy {
  @ViewChild('chartContainer', { static: true }) chartContainer!: ElementRef<HTMLDivElement>;

  @Input() data: D3BarDatum[] = [];
  @Input() maxValue = 100;
  @Input() accentColor = '#4f46e5';
  @Input() caption = 'D3.js interactive skill & role comparison chart';
  @Input() valueSuffix = '%';

  private resizeObserver?: ResizeObserver;

  ngOnChanges(): void {
    this.renderChart();
    if (!this.resizeObserver && typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.renderChart());
      this.resizeObserver.observe(this.chartContainer.nativeElement);
    }
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
  }

  private renderChart(): void {
    const host = this.chartContainer?.nativeElement;
    if (!host) return;
    d3.select(host).selectAll('*').remove();

    if (!this.data || this.data.length === 0) {
      d3.select(host)
        .append('p')
        .attr('class', 'hint')
        .text('No data available yet for visualization.');
      return;
    }

    const width = Math.max(320, host.clientWidth || 480);
    const margin = { top: 14, right: 48, bottom: 26, left: 155 };
    const rowHeight = 36;
    const height = Math.max(180, this.data.length * rowHeight + margin.top + margin.bottom);
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const svg = d3
      .select(host)
      .append('svg')
      .attr('role', 'img')
      .attr('aria-label', this.caption)
      .attr('viewBox', `0 0 ${width} ${height}`)
      .style('width', '100%')
      .style('height', 'auto');

    svg.append('title').text(this.caption);

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const computedMax = this.maxValue > 0 ? this.maxValue : d3.max(this.data, (d) => d.value) || 10;
    const x = d3.scaleLinear().domain([0, computedMax]).range([0, innerWidth]);
    const y = d3
      .scaleBand()
      .domain(this.data.map((d) => d.label))
      .range([0, innerHeight])
      .padding(0.32);

    g.append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(d3.axisBottom(x).ticks(4))
      .selectAll('text')
      .style('font-size', '11px')
      .style('fill', '#64748b');

    g.append('g')
      .call(d3.axisLeft(y).tickSize(0))
      .call((axis) => axis.select('.domain').remove())
      .selectAll('text')
      .style('font-size', '12px')
      .style('font-weight', '600')
      .style('fill', '#1e293b')
      .text((d) => {
        const text = String(d);
        return text.length > 20 ? `${text.slice(0, 18)}…` : text;
      });

    // Track bars
    g.selectAll('.bg-bar')
      .data(this.data)
      .enter()
      .append('rect')
      .attr('x', 0)
      .attr('y', (d) => y(d.label) ?? 0)
      .attr('width', innerWidth)
      .attr('height', y.bandwidth())
      .attr('rx', 6)
      .attr('fill', '#eef2ff');

    // Value bars
    g.selectAll('.val-bar')
      .data(this.data)
      .enter()
      .append('rect')
      .attr('x', 0)
      .attr('y', (d) => y(d.label) ?? 0)
      .attr('width', (d) => Math.max(4, x(Math.min(computedMax, d.value))))
      .attr('height', y.bandwidth())
      .attr('rx', 6)
      .attr('fill', this.accentColor);

    // Value labels
    g.selectAll('.val-label')
      .data(this.data)
      .enter()
      .append('text')
      .attr('x', (d) => x(Math.min(computedMax, d.value)) + 8)
      .attr('y', (d) => (y(d.label) ?? 0) + y.bandwidth() / 2 + 4)
      .style('font-size', '12px')
      .style('font-weight', '700')
      .style('fill', '#0f172a')
      .text((d) => `${d.value}${this.valueSuffix}`);
  }
}
