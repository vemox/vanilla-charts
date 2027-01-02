# Requests to the library

## docs/guide.md, "Large series"

The README describes `count` and `chart.indexed`, but the guide does not. The guide also still says that the chart takes about 150 ms to index a hundred million rows. Please add `setArrays({ count, read })` and `indexed` there and check that number. The speed page has a short section on both until then.
