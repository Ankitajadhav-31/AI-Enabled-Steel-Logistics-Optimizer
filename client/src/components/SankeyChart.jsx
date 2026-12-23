import { useEffect, useRef } from 'react';
import { sankey, sankeyLinkHorizontal } from 'd3-sankey';
import { select } from 'd3-selection';
import { scaleOrdinal } from 'd3-scale';
import { schemeCategory10 } from 'd3-scale-chromatic';

const SankeyChart = ({ data, width = 1000, height = 600 }) => {
  const svgRef = useRef(null);

  useEffect(() => {
    if (!data || !data.nodes || !data.links || !svgRef.current) return;
    
    // Validate data has valid values
    const hasValidData = data.nodes.length > 0 && data.links.length > 0 &&
      data.links.every(link => typeof link.value === 'number' && !isNaN(link.value));
    
    if (!hasValidData) {
      console.warn('SankeyChart: Invalid or empty data provided');
      return;
    }

    // Clear previous content
    const svg = select(svgRef.current);
    svg.selectAll('*').remove();

    // Set up dimensions
    const margin = { top: 10, right: 10, bottom: 10, left: 10 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    // Create SVG group
    const g = svg
      .attr('width', width)
      .attr('height', height)
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // Create Sankey generator
    const sankeyGenerator = sankey()
      .nodeWidth(20)
      .nodePadding(20)
      .extent([[0, 0], [innerWidth, innerHeight]]);

    // Generate Sankey layout
    const { nodes, links } = sankeyGenerator({
      nodes: data.nodes.map(d => ({ ...d })),
      links: data.links.map(d => ({ ...d }))
    });

    // Color scale
    const color = scaleOrdinal(schemeCategory10);

    // Add links
    g.append('g')
      .selectAll('path')
      .data(links)
      .join('path')
      .attr('d', sankeyLinkHorizontal())
      .attr('stroke', d => {
        // Color based on source node
        return color(d.source.name);
      })
      .attr('stroke-width', d => Math.max(1, d.width))
      .attr('fill', 'none')
      .attr('opacity', 0.5)
      .on('mouseover', function() {
        select(this).attr('opacity', 0.8);
      })
      .on('mouseout', function() {
        select(this).attr('opacity', 0.5);
      })
      .append('title')
      .text(d => `${d.source.name} → ${d.target.name}\n${d.value.toLocaleString()} MT`);

    // Add nodes
    const node = g.append('g')
      .selectAll('g')
      .data(nodes)
      .join('g');

    // Add node rectangles
    node.append('rect')
      .attr('x', d => d.x0)
      .attr('y', d => d.y0)
      .attr('height', d => d.y1 - d.y0)
      .attr('width', d => d.x1 - d.x0)
      .attr('fill', d => color(d.name))
      .attr('stroke', '#000')
      .attr('stroke-width', 1)
      .on('mouseover', function() {
        select(this).attr('opacity', 0.8);
      })
      .on('mouseout', function() {
        select(this).attr('opacity', 1);
      })
      .append('title')
      .text(d => `${d.name}\n${d.value?.toLocaleString() || 0} MT`);

    // Add node labels
    node.append('text')
      .attr('x', d => d.x0 < innerWidth / 2 ? d.x1 + 6 : d.x0 - 6)
      .attr('y', d => (d.y1 + d.y0) / 2)
      .attr('dy', '0.35em')
      .attr('text-anchor', d => d.x0 < innerWidth / 2 ? 'start' : 'end')
      .attr('font-size', '12px')
      .attr('font-weight', 'bold')
      .attr('fill', '#333')
      .text(d => d.name);

    // Add value labels
    node.append('text')
      .attr('x', d => d.x0 < innerWidth / 2 ? d.x1 + 6 : d.x0 - 6)
      .attr('y', d => (d.y1 + d.y0) / 2 + 15)
      .attr('dy', '0.35em')
      .attr('text-anchor', d => d.x0 < innerWidth / 2 ? 'start' : 'end')
      .attr('font-size', '10px')
      .attr('fill', '#666')
      .text(d => `${(d.value || 0).toLocaleString()} MT`);

  }, [data, width, height]);

  return (
    <div className="w-full overflow-x-auto">
      <svg ref={svgRef} style={{ display: 'block', margin: '0 auto' }}></svg>
    </div>
  );
};

export default SankeyChart;
