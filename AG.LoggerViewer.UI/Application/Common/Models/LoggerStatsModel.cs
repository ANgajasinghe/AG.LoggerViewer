namespace AG.LoggerViewer.UI.Application.Common.Models
{
    public class LoggerStatsModel
    {
        public int NumberOfLines { get; set; }
        public int FatalCount { get; set; }
        public int ErrorCount { get; set; }
        public int WarningCount { get; set; }
        public int InformationCount { get; set; }
        public int DebugCount { get; set; }
        public int VerboseCount { get; set; }
    }
}