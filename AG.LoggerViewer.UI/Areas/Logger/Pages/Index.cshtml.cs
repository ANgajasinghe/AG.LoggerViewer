#nullable enable
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using AG.LoggerViewer.UI.Application.Common;
using AG.LoggerViewer.UI.Application.Common.Dto;
using AG.LoggerViewer.UI.Application.Common.Models;
using AG.LoggerViewer.UI.Application.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;

namespace AG.LoggerViewer.UI.Areas.Logger.Pages
{
    public class IndexModel : PageModel
    {
        private readonly DateTimeService _dateTimeService;
        private readonly ILoggerReadService _loggerReadService;

        public IndexModel(
            DateTimeService dateTimeService,
            ILoggerReadService loggerReadService)
        {
            _dateTimeService = dateTimeService;
            _loggerReadService = loggerReadService;
        }

        public string? Message { get; set; }
        public int FileCountFromLoggerPath { get; set; }
        public string? SelectedFileName { get; set; }
        public DateTime? StartDate { get; set; }
        public DateTime? EndDate { get; set; }
        public List<KeyValueDto> KeyValueDtos { get; set; } = new();
        public LoggerStatsModel LoggerStats { get; set; } = new();
        public List<JsonLoggerModel> JsonLoggerModels { get; set; } = new();
        public string ChartDataJson { get; set; } = "{}";
        public string ActiveFilter { get; set; } = "";

        public IActionResult OnGet(string? file, string? filter, DateTime? startDate, DateTime? endDate)
        {
            try
            {
                if (startDate != null && endDate != null)
                {
                    KeyValueDtos = _loggerReadService.GetFileNamesAndPathFromDateFilter(startDate, endDate);
                    StartDate = startDate;
                    EndDate = endDate;
                    file = _loggerReadService.GetFileNameFromDate(endDate);
                }
                else
                    KeyValueDtos = _loggerReadService.GetTopMostFileNamesAndPath(20);

                if (string.IsNullOrWhiteSpace(file))
                {
                    var todayFile  = _loggerReadService.GetTodayFileName();
                    var recentFiles = _loggerReadService.GetTopMostFileNamesAndPath(1);
                    file = recentFiles.Any(f => f.Key == todayFile)
                        ? todayFile
                        : recentFiles.FirstOrDefault()?.Key ?? todayFile;
                }

                var loggerRes = _loggerReadService.ReadLoggerFileFromFileName(file);

                JsonLoggerModels = filter switch
                {
                    AgLoggerConst.Error => loggerRes.Where(x => x.Level == AgLoggerConst.Error).ToList(),
                    AgLoggerConst.Warning => loggerRes.Where(x => x.Level == AgLoggerConst.Warning).ToList(),
                    AgLoggerConst.Information => loggerRes.Where(x => x.Level == AgLoggerConst.Information).ToList(),
                    _ => loggerRes
                };

                SelectedFileName = file;
                ActiveFilter = filter ?? "";
                LoggerStats = _loggerReadService.GetDailyLoggerStats(loggerRes);
                FileCountFromLoggerPath = _loggerReadService.GetFilesFromLoggerPath().Length;

                ChartDataJson = BuildChartData(loggerRes);

                return Page();
            }
            catch (Exception e)
            {
                TempData["ErrorMessage"] = e.Message;
                return RedirectToPage("./Error");
            }
        }

        private static string BuildChartData(List<JsonLoggerModel> entries)
        {
            var byHour   = entries.GroupBy(x => x.Timestamp.Hour).ToDictionary(g => g.Key, g => g.ToList());
            var hours    = Enumerable.Range(0, 24).ToArray();
            var labels   = hours.Select(h => $"{h:D2}:00").ToArray();
            var fatals   = hours.Select(h => byHour.TryGetValue(h, out var g) ? g.Count(x => x.Level == AgLoggerConst.Fatal)       : 0).ToArray();
            var errors   = hours.Select(h => byHour.TryGetValue(h, out var g) ? g.Count(x => x.Level == AgLoggerConst.Error)       : 0).ToArray();
            var warnings = hours.Select(h => byHour.TryGetValue(h, out var g) ? g.Count(x => x.Level == AgLoggerConst.Warning)     : 0).ToArray();
            var infos    = hours.Select(h => byHour.TryGetValue(h, out var g) ? g.Count(x => x.Level == AgLoggerConst.Information) : 0).ToArray();
            var debugs   = hours.Select(h => byHour.TryGetValue(h, out var g) ? g.Count(x => x.Level == AgLoggerConst.Debug)       : 0).ToArray();
            var verboses = hours.Select(h => byHour.TryGetValue(h, out var g) ? g.Count(x => x.Level == AgLoggerConst.Verbose)     : 0).ToArray();

            return JsonSerializer.Serialize(new { labels, fatals, errors, warnings, infos, debugs, verboses });
        }
    }
}
