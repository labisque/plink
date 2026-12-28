// The everyday list behind "Add the basics". Fixed ids, so that the same items sent by Claude never appear twice.
export const BASICS = [
  { id: 'b-bed', kind: 'build', title: 'Make the bed', size: 1 },
  { id: 'b-teeth', kind: 'build', title: 'Brush teeth', times: 2 },
  { id: 'b-water', kind: 'build', title: 'Drink a glass of water', times: 4 },
  { id: 'b-greens', kind: 'build', title: 'Eat fruit or vegetables', times: 2 },
  { id: 'b-walk', kind: 'build', title: 'Walk outside for 20 minutes', tiny: 'Once around the block' },
  { id: 'b-tidy', kind: 'build', title: 'Tidy up for 5 minutes', tiny: 'Put one thing away', size: 1 },
  { id: 'b-read', kind: 'build', title: 'Read 10 pages', tiny: 'One page' },
  { id: 'b-sleep', kind: 'build', title: 'Go to bed on time', tiny: 'Phone away, lights off' },
  { id: 'b-clean', kind: 'build', title: 'Clean the home', tiny: 'One room', days: [6], size: 3 },
  { id: 'b-plan', kind: 'build', title: 'Plan the week', tiny: 'Pick one thing that matters', days: [7] },
];
